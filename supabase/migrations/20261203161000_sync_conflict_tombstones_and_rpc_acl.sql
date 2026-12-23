-- Keep parent tombstones distinct from child-record deletes and close the unguarded sale RPC.
create or replace function public.burhan_sync_commit_sale_guard(
  p_business_id uuid,
  p_sale jsonb,
  p_items jsonb default '[]'::jsonb,
  p_payments jsonb default '[]'::jsonb,
  p_after_change_id bigint default 0,
  p_operation text default 'UPDATE'
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sale_id text;
  v_current jsonb;
  v_event jsonb;
  v_latest_change bigint;
  v_child_change bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null or not exists (
    select 1 from public.business_members bm
    where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true
  ) then raise exception 'Active business membership required'; end if;
  v_sale_id := nullif(p_sale->>'id','');
  if v_sale_id is null then raise exception 'Sale ID is required'; end if;
  if p_operation not in ('INSERT','UPDATE') then raise exception 'Unsupported sale sync operation'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':sales:'||v_sale_id,0));
  select to_jsonb(s) into v_current from public.sales s
  where s.business_id=p_business_id and s.id=v_sale_id for update;

  select max(c.change_id) into v_latest_change
  from public.business_sync_changes c
  where c.business_id=p_business_id and c.table_name='sales' and c.record_id=v_sale_id
    and c.change_id>coalesce(p_after_change_id,0);
  select max(c.change_id) into v_child_change
  from public.business_sync_changes c
  where c.business_id=p_business_id and c.table_name in ('sale_items','sale_payments')
    and c.record_data->>'sale_id'=v_sale_id
    and c.change_id>coalesce(p_after_change_id,0);

  if (p_operation='INSERT' and v_current is not null and not (v_current @> jsonb_build_object('legacy_data',p_sale)))
     or (p_operation='UPDATE' and v_current is null)
     or (v_latest_change is not null and not (v_current @> jsonb_build_object('legacy_data',p_sale)))
     or v_child_change is not null then
    select to_jsonb(c) into v_event from public.business_sync_changes c
    where c.business_id=p_business_id and c.table_name='sales' and c.record_id=v_sale_id
      and c.change_id>coalesce(p_after_change_id,0)
    order by c.change_id desc limit 1;
    return jsonb_build_object('ok',false,'conflict',true,'record_data',coalesce(v_current,v_event->'record_data'),
      'remote_operation',case when v_current is not null then 'UPDATE' else coalesce(v_event->>'operation','DELETE') end,
      'change_id',greatest(coalesce(v_latest_change,0),coalesce(v_child_change,0)));
  end if;

  if v_current is not null and v_current @> jsonb_build_object('legacy_data',p_sale) and v_latest_change is not null then
    return jsonb_build_object('ok',true,'already_applied',true,'sale_id',v_sale_id);
  end if;

  perform public.burhan_sync_commit_sale(p_business_id,p_sale,p_items,p_payments);
  return jsonb_build_object('ok',true,'sale_id',v_sale_id);
end;
$$;
revoke all on function public.burhan_sync_commit_sale_guard(uuid,jsonb,jsonb,jsonb,bigint,text) from public,anon;
grant execute on function public.burhan_sync_commit_sale_guard(uuid,jsonb,jsonb,jsonb,bigint,text) to authenticated;

create or replace function public.burhan_sync_write_record(
  p_business_id uuid,
  p_table_name text,
  p_record_id text,
  p_operation text,
  p_after_change_id bigint,
  p_record jsonb,
  p_children jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_table text;
  v_write_permission text;
  v_read_permission text;
  v_current jsonb;
  v_event jsonb;
  v_latest_change bigint;
  v_child_change bigint;
  v_update_columns text;
  v_child jsonb;
  v_child_id uuid;
  v_kept_child_ids uuid[] := array[]::uuid[];
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null or not exists (
    select 1 from public.business_members bm
    where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true
  ) then raise exception 'Active business membership required'; end if;
  if p_operation not in ('INSERT','UPDATE','DELETE') then raise exception 'Unsupported record sync operation'; end if;
  if jsonb_typeof(coalesce(p_record,'{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_children,'[]'::jsonb)) <> 'array' then
    raise exception 'Invalid record sync payload';
  end if;

  if p_table_name='categories' then
    if not private.is_business_owner(p_business_id) then raise exception 'Only the owner can sync category changes'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':categories:'||coalesce(p_record->>'name',p_record_id),0));
    select to_jsonb(c) into v_current from public.categories c
      where c.business_id=p_business_id and (
        (p_operation='DELETE' and lower(c.name)=lower(coalesce(p_record->>'name',p_record_id)))
        or (p_operation<>'DELETE' and c.id::text=p_record_id)
      ) for update;
    select max(c.change_id) into v_latest_change from public.business_sync_changes c
      where c.business_id=p_business_id and c.table_name='categories'
        and c.change_id>coalesce(p_after_change_id,0)
        and (c.record_id=coalesce(v_current->>'id',p_record_id));
    if p_operation='DELETE' then
      if v_current is null then return jsonb_build_object('ok',true,'already_applied',true); end if;
      if v_latest_change is not null then
        select to_jsonb(c) into v_event from public.business_sync_changes c
          where c.business_id=p_business_id and c.table_name='categories'
            and c.record_id=v_current->>'id' and c.change_id>coalesce(p_after_change_id,0)
          order by c.change_id desc limit 1;
        return jsonb_build_object('ok',false,'conflict',true,'record_data',v_current,
          'remote_operation',case when v_event->>'table_name'=v_table then coalesce(v_event->>'operation','UPDATE') else 'UPDATE' end,
      'change_id',greatest(coalesce(v_latest_change,0),coalesce(v_child_change,0)));
      end if;
      delete from public.categories where business_id=p_business_id and lower(name)=lower(coalesce(p_record->>'name',p_record_id));
      return jsonb_build_object('ok',true);
    end if;
    if p_operation='INSERT' and v_current is not null then
      if lower(v_current->>'name')=lower(coalesce(p_record->>'name','')) then
        return jsonb_build_object('ok',true,'already_applied',true);
      end if;
      return jsonb_build_object('ok',false,'conflict',true,'record_data',v_current,'remote_operation','INSERT');
    end if;
    raise exception 'Category sync supports owner inserts and deletes only';
  end if;

  v_table := p_table_name;
  if v_table not in ('products','debts','expenses','pos_records','charging_records','activity_history') then
    raise exception 'Unsupported record sync table';
  end if;
  if p_record->>'business_id' is distinct from p_business_id::text
     or p_record->>'id' is distinct from p_record_id then
    raise exception 'Record identity does not match the active business';
  end if;

  v_write_permission := case v_table
    when 'products' then 'products.write'
    when 'debts' then 'debts.write'
    when 'expenses' then 'expenses.write'
    when 'pos_records' then 'pos.write'
    when 'charging_records' then 'charging.write'
    when 'activity_history' then 'history.write'
  end;
  v_read_permission := case v_table
    when 'products' then 'products.read'
    when 'debts' then 'debts.read'
    when 'expenses' then 'expenses.read'
    when 'pos_records' then 'pos.read'
    when 'charging_records' then 'charging.read'
    when 'activity_history' then 'history.read'
  end;
  if not private.is_business_owner(p_business_id)
     and not private.has_business_permission(p_business_id,v_write_permission) then
    raise exception 'Required record write permission is missing';
  end if;
  if p_operation='DELETE' and not private.is_business_owner(p_business_id) then
    raise exception 'Only the owner can delete cloud records';
  end if;
  if p_operation='UPDATE' and not private.is_business_owner(p_business_id)
     and not private.has_business_permission(p_business_id,v_read_permission) then
    raise exception 'Record read permission is required to safely update';
  end if;
  if v_table='activity_history' and p_operation<>'INSERT' then
    raise exception 'Activity history is append-only';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':'||v_table||':'||p_record_id,0));
  execute format('select to_jsonb(t) from public.%I t where t.business_id=$1 and t.id::text=$2 for update',v_table)
    into v_current using p_business_id,p_record_id;

  select max(c.change_id) into v_latest_change from public.business_sync_changes c
    where c.business_id=p_business_id and c.table_name=v_table and c.record_id=p_record_id
      and c.change_id>coalesce(p_after_change_id,0);
  if v_table='debts' then
    select max(c.change_id) into v_child_change
    from public.business_sync_changes c
    where c.business_id=p_business_id and c.table_name='debt_payments'
      and c.record_data->>'debt_id'=p_record_id
      and c.change_id>coalesce(p_after_change_id,0);
  end if;

  if (p_operation='INSERT' and v_current is not null and not (v_current @> p_record))
     or (p_operation='UPDATE' and v_current is null)
     or (v_latest_change is not null and not (v_current @> p_record))
     or (v_table='debts' and v_child_change is not null) then
    if v_current is null then
      select to_jsonb(c) into v_event from public.business_sync_changes c
        where c.business_id=p_business_id and c.table_name=v_table and c.record_id=p_record_id
          and c.change_id>coalesce(p_after_change_id,0)
        order by c.change_id desc limit 1;
    end if;
    return jsonb_build_object('ok',false,'conflict',true,'record_data',coalesce(v_current,v_event->'record_data'),
      'remote_operation',case when v_current is not null then 'UPDATE' else coalesce(v_event->>'operation','DELETE') end,
      'change_id',greatest(coalesce(v_latest_change,0),coalesce(v_child_change,0)));
  end if;

  if p_operation='DELETE' then
    if v_current is null then return jsonb_build_object('ok',true,'already_applied',true); end if;
    execute format('delete from public.%I where business_id=$1 and id::text=$2',v_table)
      using p_business_id,p_record_id;
    return jsonb_build_object('ok',true);
  end if;
  if v_current is not null and v_current @> p_record and v_latest_change is not null then
    return jsonb_build_object('ok',true,'already_applied',true);
  end if;

  select string_agg(format('%I=EXCLUDED.%I',a.attname,a.attname),',')
    into v_update_columns
  from pg_attribute a
  where a.attrelid=format('public.%I',v_table)::regclass
    and a.attnum>0 and not a.attisdropped and a.attgenerated=''
    and a.attname not in ('id','business_id','created_by','created_at');
  if coalesce(v_update_columns,'')='' then
    raise exception 'No writable columns found for sync table';
  end if;
  execute format(
    'insert into public.%I as target select (jsonb_populate_record(null::public.%I,$1)).* '
    'on conflict (id) do update set %s where target.business_id=$2',
    v_table,v_table,v_update_columns
  ) using p_record,p_business_id;

  if v_table='debts' then
    for v_child in select value from jsonb_array_elements(coalesce(p_children,'[]'::jsonb)) loop
      if nullif(v_child->>'id','') is null then raise exception 'Debt payment ID is required'; end if;
      v_child_id := (v_child->>'id')::uuid;
      v_kept_child_ids := array_append(v_kept_child_ids,v_child_id);
      insert into public.debt_payments (id,business_id,debt_id,amount,method,paid_at,legacy_data)
      values (v_child_id,p_business_id,p_record_id,
        coalesce(nullif(v_child->>'amount','')::numeric,0),v_child->>'method',
        coalesce(v_child->>'paid_at',v_child->>'date',v_child->>'paidAt'),v_child->'legacy_data')
      on conflict (id) do update set amount=excluded.amount,method=excluded.method,
        paid_at=excluded.paid_at,legacy_data=excluded.legacy_data
      where debt_payments.business_id=p_business_id and debt_payments.debt_id=p_record_id;
      if not found then raise exception 'Debt payment ID conflict'; end if;
    end loop;
    delete from public.debt_payments dp
      where dp.business_id=p_business_id and dp.debt_id=p_record_id
        and not (dp.id=any(v_kept_child_ids));
  elsif jsonb_array_length(coalesce(p_children,'[]'::jsonb))>0 then
    raise exception 'Child records are not supported for this table';
  end if;

  return jsonb_build_object('ok',true,'record_id',p_record_id);
end;
$$;
revoke all on function public.burhan_sync_write_record(uuid,text,text,text,bigint,jsonb,jsonb) from public,anon;
grant execute on function public.burhan_sync_write_record(uuid,text,text,text,bigint,jsonb,jsonb) to authenticated;


-- The low-level sale writer is callable only through the guarded RPC.
revoke all on function public.burhan_sync_commit_sale(uuid,jsonb,jsonb,jsonb) from public,anon,authenticated;
