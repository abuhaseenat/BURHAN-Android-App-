-- Atomic record-level sync writes with server-side conflict checks.
-- Also correct owner updates of existing staff-created sales.
create or replace function public.burhan_sync_commit_sale(
  p_business_id uuid,
  p_sale jsonb,
  p_items jsonb default '[]'::jsonb,
  p_payments jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_sale_id text;
  v_existing_creator uuid;
  v_item jsonb;
  v_payment jsonb;
  v_index integer := 0;
  v_child_id uuid;
  v_items jsonb := coalesce(p_items,'[]'::jsonb);
  v_payments jsonb := coalesce(p_payments,'[]'::jsonb);
  v_sale_exists boolean := false;
  v_kept_item_ids uuid[] := ARRAY[]::uuid[];
  v_kept_payment_ids uuid[] := ARRAY[]::uuid[];
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null then raise exception 'Business ID is required'; end if;
  if jsonb_typeof(p_sale) <> 'object' or jsonb_typeof(v_items) <> 'array'
     or jsonb_typeof(v_payments) <> 'array' then raise exception 'Invalid sale payload'; end if;
  v_sale_id := nullif(p_sale->>'id','');
  if v_sale_id is null then raise exception 'Sale ID is required'; end if;
  select created_by into v_existing_creator from public.sales
  where business_id=p_business_id and id=v_sale_id for update;
  v_sale_exists := found;
  if v_sale_exists then
    if v_existing_creator is distinct from auth.uid()
       and not private.is_business_owner(p_business_id) then
      raise exception 'Sale belongs to another user or is a legacy record';
    end if;
    if not private.has_business_permission(p_business_id,'sales.update') then
      raise exception 'Active sales update permission required';
    end if;
  elsif not private.has_business_permission(p_business_id,'sales.create') then
    raise exception 'Active sales create permission required';
  end if;
  insert into public.sales (
    id,business_id,date,subtotal,discount,surplus,total,paid,balance,method,customer,phone,due_date,
    cancelled,customer_name,customer_phone,receipt_no,status,created_by,legacy_data
  ) values (
    v_sale_id,p_business_id,p_sale->>'date',
    coalesce(nullif(p_sale->>'subtotal','')::numeric,0),coalesce(nullif(p_sale->>'discount','')::numeric,0),
    coalesce(nullif(p_sale->>'surplus','')::numeric,0),coalesce(nullif(p_sale->>'total','')::numeric,0),
    coalesce(nullif(p_sale->>'paid','')::numeric,0),coalesce(nullif(p_sale->>'balance','')::numeric,0),
    p_sale->>'method',p_sale->>'customer',p_sale->>'phone',p_sale->>'dueDate',
    coalesce((p_sale->>'cancelled')::boolean,false),p_sale->>'customer',p_sale->>'phone',
    p_sale->>'receiptNo',p_sale->>'status',auth.uid(),p_sale
  )
  on conflict (id) do update set
    date=excluded.date,subtotal=excluded.subtotal,discount=excluded.discount,surplus=excluded.surplus,
    total=excluded.total,paid=excluded.paid,balance=excluded.balance,method=excluded.method,
    customer=excluded.customer,phone=excluded.phone,due_date=excluded.due_date,cancelled=excluded.cancelled,
    customer_name=excluded.customer_name,customer_phone=excluded.customer_phone,
    receipt_no=coalesce(excluded.receipt_no,sales.receipt_no),status=excluded.status,legacy_data=excluded.legacy_data
  where sales.business_id=p_business_id and (sales.created_by=auth.uid() or private.is_business_owner(p_business_id));
  if not found then raise exception 'Sale could not be safely written'; end if;
  for v_item in select value from jsonb_array_elements(v_items) loop
    v_index := v_index + 1;
    if nullif(v_item->>'id','') is null then
      v_child_id := (
        substr(md5(p_business_id::text||':'||v_sale_id||':item:'||v_index),1,8)||'-'||
        substr(md5(p_business_id::text||':'||v_sale_id||':item:'||v_index),9,4)||'-4'||
        substr(md5(p_business_id::text||':'||v_sale_id||':item:'||v_index),14,3)||'-a'||
        substr(md5(p_business_id::text||':'||v_sale_id||':item:'||v_index),18,3)||'-'||
        substr(md5(p_business_id::text||':'||v_sale_id||':item:'||v_index),21,12)
      )::uuid;
    else v_child_id := (v_item->>'id')::uuid; end if;
    v_kept_item_ids := array_append(v_kept_item_ids, v_child_id);
    insert into public.sale_items (
      id,business_id,sale_id,product_id,line_number,name,photo_path,qty,unit_price,unit_cost,
      discount,surplus,category,cost_snapshot,discount_per_unit,line_total,variant_id,variant_label,legacy_data
    ) values (
      v_child_id,p_business_id,v_sale_id,v_item->>'productId',v_index,v_item->>'name',
      coalesce(v_item->>'photoPath',v_item->>'photo'),
      coalesce(nullif(v_item->>'qty','')::numeric,0),coalesce(nullif(v_item->>'unitPrice','')::numeric,0),
      coalesce(nullif(v_item->>'unitCost','')::numeric,0),coalesce(nullif(v_item->>'discount','')::numeric,0),
      coalesce(nullif(v_item->>'surplus','')::numeric,0),
      coalesce(v_item->>'category',(select p.category_name from public.products p where p.business_id=p_business_id and p.id=v_item->>'productId')),
      coalesce(nullif(v_item->>'unitCost','')::numeric,0),nullif(v_item->>'discountPerUnit','')::numeric,
      coalesce(nullif(v_item->>'lineTotal','')::numeric,
        coalesce(nullif(v_item->>'qty','')::numeric,0)*
        (coalesce(nullif(v_item->>'unitPrice','')::numeric,0)-coalesce(nullif(v_item->>'discount','')::numeric,0))),
      v_item->>'variantId',coalesce(v_item->>'variantLabel',v_item->>'variantName'),v_item
    )
    on conflict (id) do update set qty=excluded.qty,unit_price=excluded.unit_price,unit_cost=excluded.unit_cost,
      discount=excluded.discount,surplus=excluded.surplus,line_total=excluded.line_total,legacy_data=excluded.legacy_data
    where sale_items.business_id=p_business_id and sale_items.sale_id=v_sale_id;
    if not found then raise exception 'Sale item ID conflict'; end if;
  end loop;
  if jsonb_array_length(v_payments)=0 and coalesce(nullif(p_sale->>'paid','')::numeric,0)>0 then
    v_payments := jsonb_build_array(jsonb_build_object(
      'amount',p_sale->>'paid','method',p_sale->>'method','paidAt',p_sale->>'date','source','sale_summary'
    ));
  end if;
  v_index := 0;
  for v_payment in select value from jsonb_array_elements(v_payments) loop
    v_index := v_index + 1;
    if nullif(v_payment->>'id','') is null then
      v_child_id := (
        substr(md5(p_business_id::text||':'||v_sale_id||':payment:'||v_index),1,8)||'-'||
        substr(md5(p_business_id::text||':'||v_sale_id||':payment:'||v_index),9,4)||'-4'||
        substr(md5(p_business_id::text||':'||v_sale_id||':payment:'||v_index),14,3)||'-a'||
        substr(md5(p_business_id::text||':'||v_sale_id||':payment:'||v_index),18,3)||'-'||
        substr(md5(p_business_id::text||':'||v_sale_id||':payment:'||v_index),21,12)
      )::uuid;
    else v_child_id := (v_payment->>'id')::uuid; end if;
    v_kept_payment_ids := array_append(v_kept_payment_ids, v_child_id);
    insert into public.sale_payments (id,business_id,sale_id,amount,method,paid_at,legacy_data)
    values (v_child_id,p_business_id,v_sale_id,coalesce(nullif(v_payment->>'amount','')::numeric,0),
      v_payment->>'method',coalesce(v_payment->>'paidAt',v_payment->>'date'),v_payment)
    on conflict (id) do update set amount=excluded.amount,method=excluded.method,
      paid_at=excluded.paid_at,legacy_data=excluded.legacy_data
    where sale_payments.business_id=p_business_id and sale_payments.sale_id=v_sale_id;
    if not found then raise exception 'Sale payment ID conflict'; end if;
  end loop;
  delete from public.sale_items si
  where si.business_id=p_business_id and si.sale_id=v_sale_id
    and not (si.id = any(v_kept_item_ids));
  delete from public.sale_payments sp
  where sp.business_id=p_business_id and sp.sale_id=v_sale_id
    and not (sp.id = any(v_kept_payment_ids));
  return jsonb_build_object('ok',true,'sale_id',v_sale_id,'items',jsonb_array_length(v_items),
    'payments',jsonb_array_length(v_payments));
end;
$$;
revoke all on function public.burhan_sync_commit_sale(uuid,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.burhan_sync_commit_sale(uuid,jsonb,jsonb,jsonb) to authenticated;



-- Serialize sync writes per record and reject changes made after the device's
-- last confirmed pull. The check and write run in one database transaction.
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
    where c.business_id=p_business_id and c.change_id>coalesce(p_after_change_id,0)
      and (
        (c.table_name='sales' and c.record_id=v_sale_id)
        or (c.table_name in ('sale_items','sale_payments') and c.record_data->>'sale_id'=v_sale_id)
      )
    order by c.change_id desc limit 1;
    return jsonb_build_object('ok',false,'conflict',true,'record_data',coalesce(v_current,v_event->'record_data'),
      'remote_operation',case when v_event->>'table_name'='sales' then coalesce(v_event->>'operation','UPDATE') else 'UPDATE' end,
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
    select to_jsonb(c) into v_event from public.business_sync_changes c
      where c.business_id=p_business_id and c.change_id>coalesce(p_after_change_id,0)
        and (
          (c.table_name=v_table and c.record_id=p_record_id)
          or (v_table='debts' and c.table_name='debt_payments' and c.record_data->>'debt_id'=p_record_id)
        )
      order by c.change_id desc limit 1;
    return jsonb_build_object('ok',false,'conflict',true,'record_data',coalesce(v_current,v_event->'record_data'),
      'remote_operation',coalesce(v_event->>'operation','UPDATE'),'change_id',v_latest_change);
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
