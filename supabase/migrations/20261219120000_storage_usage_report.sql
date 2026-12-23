-- Storage page: real cloud space for the owner's business (read only).
-- Files in both private buckets under <business_id>/, grouped by kind, plus the
-- database size (free plan: 1 GB files, 500 MB database). Old product photo
-- copies = files under products/ that no product points to any more.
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
    select jsonb_array_elements_text(case when jsonb_typeof(p.photos) = 'array' then p.photos else '[]'::jsonb end) as path
    from public.products p where p.business_id = p_business_id
    union
    select p.photo_path from public.products p where p.business_id = p_business_id and p.photo_path is not null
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
        from files f where f.kind = 'products' and not exists (select 1 from refs r where r.path = f.name)),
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
