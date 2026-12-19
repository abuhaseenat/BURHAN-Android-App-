-- Storage tools: safer "old photo copies" and the list the owner can clean.
-- A product photo file counts as used if any product row (photos, photo_path, variants or any other
-- field), any sale item, any online order item or the store logo names it. Files younger than
-- 3 days are never listed (a phone may still be sending the product that uses them).
create or replace function public.burhan_photo_refs(p_business_id uuid)
returns table(path text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select distinct m[1] from (
    select regexp_matches(p::text, '(' || p_business_id::text || '/products/[^"\\ ,\]]+)', 'g') m
      from public.products p where p.business_id = p_business_id
    union all
    select array[s.photo_path] from public.sale_items s where s.photo_path like p_business_id::text || '/%'
    union all
    select array[o.photo_path] from public.online_order_items o where o.photo_path like p_business_id::text || '/%'
    union all
    select array[st.logo_path] from public.online_store_settings st where st.logo_path like p_business_id::text || '/%'
  ) x where m[1] is not null;
$$;
revoke all on function public.burhan_photo_refs(uuid) from public, anon, authenticated;

create or replace function public.burhan_storage_old_photo_list(p_business_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public, storage, pg_temp
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception 'Only the business owner can clean storage.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('name', o.name, 'bytes', coalesce((o.metadata->>'size')::bigint, 0)) order by o.name)
    from storage.objects o
    where o.bucket_id = 'burhan-business-testing'
      and o.name like p_business_id::text || '/products/%'
      and o.created_at < now() - interval '3 days'
      and not exists (select 1 from public.burhan_photo_refs(p_business_id) r where r.path = o.name)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.burhan_storage_old_photo_list(uuid) from public, anon;
grant execute on function public.burhan_storage_old_photo_list(uuid) to authenticated;

-- Usage report now uses the same rule for old copies.
create or replace function public.burhan_storage_usage(p_business_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, storage, pg_temp
as $$
declare
  v_out jsonb;
  v_prefix text := p_business_id::text || '/';
begin
  if auth.uid() is null or not exists (
    select 1 from public.business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception 'Only the business owner can see storage use.' using errcode = '42501';
  end if;

  with refs as (
    select path from public.burhan_photo_refs(p_business_id)
  ),
  files as (
    select o.bucket_id, o.name, coalesce((o.metadata->>'size')::bigint, 0) as bytes,
      case
        when o.bucket_id = 'burhan-business-backups' then 'backups'
        when split_part(o.name, '/', 2) = 'products' then 'products'
        when split_part(o.name, '/', 2) = 'sale-items' then 'sales'
        when split_part(o.name, '/', 2) = 'trips' then 'trips'
        else 'other'
      end as kind
    from storage.objects o
    where o.bucket_id in ('burhan-business-backups', 'burhan-business-testing')
      and o.name like v_prefix || '%'
  )
  select jsonb_build_object(
    'files', coalesce((select jsonb_object_agg(kind, jsonb_build_object('count', n, 'bytes', b)) from (
        select kind, count(*) n, sum(bytes) b from files group by kind) k), '{}'::jsonb),
    'files_total', coalesce((select sum(bytes) from files), 0),
    'old_photos', (select jsonb_build_object('count', count(*), 'bytes', coalesce(sum(bytes), 0))
        from files f join storage.objects so on so.bucket_id = f.bucket_id and so.name = f.name
        where f.kind = 'products' and so.created_at < now() - interval '3 days' and not exists (select 1 from refs r where r.path = f.name)),
    'project_files_total', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'db_bytes', pg_database_size(current_database()),
    'files_limit', 1073741824,
    'db_limit', 524288000,
    'checked_at', now()
  ) into v_out;
  return v_out;
end;
$$;

revoke all on function public.burhan_storage_usage(uuid) from public, anon;
grant execute on function public.burhan_storage_usage(uuid) to authenticated;
