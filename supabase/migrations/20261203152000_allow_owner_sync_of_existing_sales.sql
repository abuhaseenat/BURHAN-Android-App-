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
  where sales.business_id=p_business_id and sales.created_by=auth.uid();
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
