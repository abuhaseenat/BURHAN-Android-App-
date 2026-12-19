-- Photo lists joined with "|" in one field (older products) were read as one long path, so
-- their files were counted as "old copies" although a product uses them. Stop at "|" too.
create or replace function public.burhan_photo_refs(p_business_id uuid)
returns table(path text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select distinct m[1] from (
    select regexp_matches(p::text, '(' || p_business_id::text || '/products/[^"\\ ,|\]]+)', 'g') m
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
