-- Keep website-order cloud commits aligned with the local record model.
-- Return canonical child IDs/timestamps and mirror initial deposits in the debt ledger.
CREATE OR REPLACE FUNCTION public.complete_public_online_order_sale(p_order_id uuid, p_payment_method text, p_payments jsonb, p_sale_id text, p_receipt_no text, p_due_date text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_order public.online_orders%rowtype;
  v_line public.online_order_items%rowtype;
  v_product public.products%rowtype;
  v_variant jsonb;
  v_variant_found boolean;
  v_new_variants jsonb;
  v_is_supplier boolean;
  v_paid numeric := 0;
  v_balance numeric := 0;
  v_payment jsonb;
  v_payment_method text;
  v_debt_id text;
  v_payment_id uuid;
  v_sale_payment_rows jsonb := '[]'::jsonb;
  v_debt_payment_rows jsonb := '[]'::jsonb;
  v_line_number integer := 0;
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Sign in is required to process a website order';
  end if;
  if coalesce(trim(p_sale_id),'') = '' or coalesce(trim(p_receipt_no),'') = '' then
    raise exception 'A sale reference and receipt number are required';
  end if;
  if p_payment_method not in ('Cash','POS','Transfer / OPay','Split payment','Credit') then
    raise exception 'Choose a valid payment method';
  end if;
  if jsonb_typeof(p_payments) <> 'array' then
    raise exception 'Payment details are invalid';
  end if;

  select * into v_order
  from public.online_orders
  where id = p_order_id
  for update;

  if not found then raise exception 'Order not found'; end if;
  if not private.is_business_owner(v_order.business_id) then
    raise exception 'Only the business owner can complete website orders';
  end if;
  if v_order.status not in ('pending','confirmed') then
    raise exception 'This order is no longer pending. Refresh and check its status.';
  end if;

  for v_payment in select value from jsonb_array_elements(p_payments)
  loop
    v_payment_method := coalesce(v_payment->>'method','');
    if v_payment_method not in ('Cash','POS','Transfer / OPay') then
      raise exception 'Invalid payment method in payment breakdown';
    end if;
    if coalesce(v_payment->>'amount','') !~ '^([0-9]+)([.][0-9]{1,2})?$' then
      raise exception 'Enter a valid payment amount';
    end if;
    if (v_payment->>'amount')::numeric < 0 then
      raise exception 'Payment amounts cannot be negative';
    end if;
    v_paid := v_paid + (v_payment->>'amount')::numeric;
  end loop;

  if v_paid > v_order.total then raise exception 'Amount paid cannot exceed the order total'; end if;
  if v_paid = 0 and p_payment_method <> 'Credit' then
    raise exception 'Record a payment or select Credit for an unpaid order';
  end if;
  if p_payment_method = 'Split payment' and jsonb_array_length(p_payments) < 2 then
    raise exception 'Enter at least two payment methods for a split payment';
  end if;
  if p_payment_method <> 'Split payment' and p_payment_method <> 'Credit' then
    if jsonb_array_length(p_payments) <> 1
       or (p_payments->0->>'method') <> p_payment_method then
      raise exception 'Payment details do not match the selected payment method';
    end if;
  end if;
  if p_payment_method = 'Credit' and jsonb_array_length(p_payments) > 1 then
    raise exception 'Credit can contain only one deposit method';
  end if;

  v_balance := greatest(0, v_order.total - v_paid);

  insert into public.sales (
    id, business_id, date, subtotal, discount, surplus, total, paid, balance,
    method, customer, phone, due_date, cancelled, customer_name, customer_phone,
    receipt_no, status, legacy_data
  ) values (
    p_sale_id, v_order.business_id, v_now::text, v_order.subtotal,
    coalesce(v_order.discount,0), 0, v_order.total, v_paid, v_balance,
    p_payment_method, v_order.customer_name, v_order.customer_phone,
    coalesce(p_due_date,''), false, v_order.customer_name, v_order.customer_phone,
    p_receipt_no, 'completed',
    jsonb_build_object(
      'source','Website Order',
      'channel','website',
      'online_order_id',v_order.id,
      'order_number',v_order.order_number,
      'delivery_address',v_order.delivery_address,
      'customer_note',v_order.customer_note,
      'payment_status',case when v_balance=0 then 'paid' when v_paid>0 then 'partial' else 'unpaid' end
    )
  );

  for v_line in
    select * from public.online_order_items
    where order_id = p_order_id
    order by created_at, id
  loop
    v_line_number := v_line_number + 1;
    select * into v_product
    from public.products
    where id = v_line.product_id and business_id = v_order.business_id
    for update;

    if not found or not v_product.online_visible then
      raise exception 'A product in this order is no longer available';
    end if;

    v_is_supplier := coalesce(v_product.legacy_data->>'productType','') = 'supplier';
    if v_is_supplier then
      if lower(coalesce(v_product.legacy_data->>'supplierAvailability','')) <> 'available' then
        raise exception 'Supplier availability changed. Please check with the supplier before completing this order.';
      end if;
    elsif v_line.variant_id is not null then
      v_variant_found := false;
      for v_variant in
        select value from jsonb_array_elements(coalesce(v_product.variants,'[]'::jsonb))
      loop
        if v_variant->>'id' = v_line.variant_id then
          v_variant_found := true;
          if coalesce((v_variant->>'qty')::numeric,0) < v_line.quantity then
            raise exception 'Insufficient stock for variation: %', v_line.product_name;
          end if;
        end if;
      end loop;
      if not v_variant_found then raise exception 'A selected variation is no longer available'; end if;

      select jsonb_agg(
        case when x->>'id' = v_line.variant_id
          then jsonb_set(x,'{qty}',to_jsonb(coalesce((x->>'qty')::numeric,0)-v_line.quantity))
          else x end
      ) into v_new_variants
      from jsonb_array_elements(coalesce(v_product.variants,'[]'::jsonb)) x;

      update public.products
      set variants=coalesce(v_new_variants,'[]'::jsonb),
          qty=greatest(0,coalesce(qty,0)-v_line.quantity)
      where id=v_product.id and business_id=v_order.business_id;
    else
      if coalesce(v_product.qty,0) < v_line.quantity then
        raise exception 'Insufficient stock for product: %', v_line.product_name;
      end if;
      update public.products
      set qty=coalesce(qty,0)-v_line.quantity
      where id=v_product.id and business_id=v_order.business_id;
    end if;

    insert into public.sale_items (
      business_id, sale_id, product_id, line_number, name, photo_path,
      qty, unit_price, unit_cost, discount, surplus, category, cost_snapshot,
      discount_per_unit, line_total, variant_id, variant_label, legacy_data
    ) values (
      v_order.business_id, p_sale_id, v_line.product_id, v_line_number,
      v_line.product_name, v_line.photo_path, v_line.quantity, v_line.unit_price,
      coalesce(v_product.cost,0), 0, 0, v_product.category_name,
      coalesce(v_product.cost,0), 0, v_line.line_total, v_line.variant_id,
      v_line.variant_label,
      jsonb_build_object('productId',v_line.product_id,'name',v_line.product_name,
        'qty',v_line.quantity,'unitPrice',v_line.unit_price,'unitCost',coalesce(v_product.cost,0),
        'discount',0,'variantId',v_line.variant_id,'variantLabel',v_line.variant_label,
        'category',v_product.category_name,'source','Website Order','online_order_id',v_order.id)
    );
  end loop;

  for v_payment in select value from jsonb_array_elements(p_payments)
  loop
    if (v_payment->>'amount')::numeric > 0 then
      v_payment_id := gen_random_uuid();
      insert into public.sale_payments (id,business_id,sale_id,amount,method,paid_at,legacy_data)
      values (
        v_payment_id,v_order.business_id,p_sale_id,(v_payment->>'amount')::numeric,
        v_payment->>'method',v_now::text,
        jsonb_build_object('id',v_payment_id,'amount',(v_payment->>'amount')::numeric,
          'method',v_payment->>'method','date',v_now::text,'source','Website Order','online_order_id',v_order.id)
      );
      v_sale_payment_rows := v_sale_payment_rows || jsonb_build_array(jsonb_build_object(
        'id',v_payment_id,'amount',(v_payment->>'amount')::numeric,'method',v_payment->>'method','date',v_now::text
      ));
    end if;
  end loop;

  if v_balance > 0 then
    v_debt_id := 'WD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
    insert into public.debts (
      id,business_id,sale_id,customer,phone,total,paid,balance,due_date,date,legacy_data
    ) values (
      v_debt_id,v_order.business_id,p_sale_id,v_order.customer_name,v_order.customer_phone,
      v_order.total,v_paid,v_balance,coalesce(p_due_date,''),v_now::text,
      jsonb_build_object('source','Website Order','online_order_id',v_order.id,'order_number',v_order.order_number)
    );
    for v_payment in select value from jsonb_array_elements(p_payments)
    loop
      if (v_payment->>'amount')::numeric > 0 then
        v_payment_id := gen_random_uuid();
        insert into public.debt_payments (id,business_id,debt_id,amount,method,paid_at,legacy_data)
        values (
          v_payment_id,v_order.business_id,v_debt_id,(v_payment->>'amount')::numeric,
          v_payment->>'method',v_now::text,
          jsonb_build_object('id',v_payment_id,'amount',(v_payment->>'amount')::numeric,
            'method',v_payment->>'method','date',v_now::text,'source','Website Order','online_order_id',v_order.id)
        );
        v_debt_payment_rows := v_debt_payment_rows || jsonb_build_array(jsonb_build_object(
          'id',v_payment_id,'amount',(v_payment->>'amount')::numeric,'method',v_payment->>'method','date',v_now::text
        ));
      end if;
    end loop;
  end if;

  update public.online_orders
  set status='completed',
      payment_method=p_payment_method,
      payment_status=case when v_balance=0 then 'paid' when v_paid>0 then 'partial' else 'unpaid' end,
      updated_at=v_now
  where id=p_order_id and business_id=v_order.business_id and status in ('pending','confirmed');

  if not found then raise exception 'Order status changed before completion. Refresh and try again.'; end if;

  return jsonb_build_object(
    'success',true,'order_id',p_order_id,'order_number',v_order.order_number,
    'sale_id',p_sale_id,'receipt_no',p_receipt_no,'debt_id',v_debt_id,
    'sale_payments',v_sale_payment_rows,'debt_payments',v_debt_payment_rows,'status','completed',
    'payment_status',case when v_balance=0 then 'paid' when v_paid>0 then 'partial' else 'unpaid' end,
    'total',v_order.total,'paid',v_paid,'balance',v_balance
  );
end;
$function$;
