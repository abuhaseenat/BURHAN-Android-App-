
create or replace function public.burhan_sync_pull_changes(
  p_business_id uuid,
  p_after_change_id bigint default 0,
  p_limit integer default 250
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cursor bigint;
  v_rows jsonb;
  v_limit integer := least(greatest(coalesce(p_limit,250),1),500);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null or not exists (
    select 1 from public.business_members bm
    where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true
  ) then raise exception 'Active business membership required'; end if;

  select coalesce(max(c.change_id),coalesce(p_after_change_id,0))
  into v_cursor
  from public.business_sync_changes c
  where c.business_id=p_business_id;

  select coalesce(jsonb_agg(to_jsonb(page) order by page.change_id),'[]'::jsonb)
  into v_rows
  from (
    select c.change_id,c.table_name,c.record_id,c.operation,c.record_data,c.changed_by,c.changed_at
    from public.business_sync_changes c
    where c.business_id=p_business_id
      and c.change_id>coalesce(p_after_change_id,0)
      and private.can_read_business_sync_change(c.business_id,c.table_name,c.record_data)
    order by c.change_id
    limit v_limit
  ) page;

  return jsonb_build_object(
    'changes',v_rows,
    'next_cursor',case when jsonb_array_length(v_rows)>0
      then (v_rows->(jsonb_array_length(v_rows)-1)->>'change_id')::bigint
      else v_cursor end,
    'high_watermark',v_cursor,
    'has_more',exists (
      select 1 from (
        select c.change_id
        from public.business_sync_changes c
        where c.business_id=p_business_id
          and c.change_id>coalesce(p_after_change_id,0)
          and private.can_read_business_sync_change(c.business_id,c.table_name,c.record_data)
        order by c.change_id
        limit v_limit offset v_limit
      ) remaining
    )
  );
end;
$$;
revoke all on function public.burhan_sync_pull_changes(uuid,bigint,integer) from public,anon;
grant execute on function public.burhan_sync_pull_changes(uuid,bigint,integer) to authenticated;
