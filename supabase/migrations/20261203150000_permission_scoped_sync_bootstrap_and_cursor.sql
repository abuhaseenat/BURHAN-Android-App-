-- Permission-scoped initial snapshot for devices joining an existing business.
-- Uses the same visibility predicate as the incremental change feed.
create or replace function public.burhan_sync_bootstrap(
  p_business_id uuid
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_products jsonb;
  v_categories jsonb;
  v_sales jsonb;
  v_sale_items jsonb;
  v_sale_payments jsonb;
  v_debts jsonb;
  v_debt_payments jsonb;
  v_expenses jsonb;
  v_pos_records jsonb;
  v_charging_records jsonb;
  v_activity_history jsonb;
  v_high_watermark bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_business_id is null or not exists (
    select 1 from public.business_members bm
    where bm.business_id = p_business_id
      and bm.user_id = auth.uid()
      and bm.is_active = true
  ) then
    raise exception 'Active business membership required';
  end if;

  select coalesce(max(c.change_id), 0) into v_high_watermark
  from public.business_sync_changes c
  where c.business_id = p_business_id;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_products
  from public.products r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'products', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_categories
  from public.categories r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'categories', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_sales
  from public.sales r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'sales', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_sale_items
  from public.sale_items r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'sale_items', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_sale_payments
  from public.sale_payments r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'sale_payments', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_debts
  from public.debts r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'debts', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_debt_payments
  from public.debt_payments r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'debt_payments', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_expenses
  from public.expenses r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'expenses', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_pos_records
  from public.pos_records r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'pos_records', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_charging_records
  from public.charging_records r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'charging_records', to_jsonb(r));

  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) into v_activity_history
  from public.activity_history r
  where r.business_id = p_business_id
    and private.can_read_business_sync_change(p_business_id, 'activity_history', to_jsonb(r));

  return jsonb_build_object(
    'business_id', p_business_id,
    'high_watermark', v_high_watermark,
    'products', v_products,
    'categories', v_categories,
    'sales', v_sales,
    'sale_items', v_sale_items,
    'sale_payments', v_sale_payments,
    'debts', v_debts,
    'debt_payments', v_debt_payments,
    'expenses', v_expenses,
    'pos_records', v_pos_records,
    'charging_records', v_charging_records,
    'activity_history', v_activity_history
  );
end;
$$;

revoke all on function public.burhan_sync_bootstrap(uuid) from public, anon;
grant execute on function public.burhan_sync_bootstrap(uuid) to authenticated;

-- When a page is exhausted, advance to the high watermark so inaccessible
-- events are not scanned again on every subsequent sync.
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
  v_has_more boolean;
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

  select exists (
    select 1 from public.business_sync_changes c
    where c.business_id=p_business_id
      and c.change_id>coalesce(p_after_change_id,0)
      and private.can_read_business_sync_change(c.business_id,c.table_name,coalesce(c.record_data,'{}'::jsonb))
    order by c.change_id
    offset v_limit
    limit 1
  ) into v_has_more;

  select coalesce(jsonb_agg(to_jsonb(page) order by page.change_id),'[]'::jsonb)
  into v_rows
  from (
    select c.change_id,c.table_name,c.record_id,c.operation,c.record_data,c.changed_by,c.changed_at
    from public.business_sync_changes c
    where c.business_id=p_business_id
      and c.change_id>coalesce(p_after_change_id,0)
      and private.can_read_business_sync_change(c.business_id,c.table_name,coalesce(c.record_data,'{}'::jsonb))
    order by c.change_id
    limit v_limit
  ) page;

  return jsonb_build_object(
    'changes',v_rows,
    'next_cursor',case
      when v_has_more and jsonb_array_length(v_rows)>0
        then (v_rows->(jsonb_array_length(v_rows)-1)->>'change_id')::bigint
      else v_cursor
    end,
    'high_watermark',v_cursor,
    'has_more',v_has_more
  );
end;
$$;

revoke all on function public.burhan_sync_pull_changes(uuid,bigint,integer) from public,anon;
grant execute on function public.burhan_sync_pull_changes(uuid,bigint,integer) to authenticated;
