-- Online orders: the owner may give an extra discount at checkout.
-- Old apps do not send p_extra_discount, so they work as before.
do $mig$
declare
  d text := pg_get_functiondef('public.complete_public_online_order_sale(uuid,text,jsonb,text,text,text)'::regprocedure);
  a text := 'p_due_date text DEFAULT NULL::text)';
  b text := $q$  for v_payment in select value from jsonb_array_elements(p_payments)
  loop
    v_payment_method$q$;
  u text := $q$  set status='completed',$q$;
begin
  if position(a in d) = 0 or position(b in d) = 0 or position(u in d) = 0 then
    raise exception 'Function is not the expected version';
  end if;
  d := replace(d, a, 'p_due_date text DEFAULT NULL::text, p_extra_discount numeric DEFAULT 0)');
  d := replace(d, b, $q$  if coalesce(p_extra_discount,0) <> 0 then
    if not (p_extra_discount > 0 and p_extra_discount <= v_order.total - coalesce(v_order.delivery_fee,0)) then
      raise exception 'The discount is not valid for this order';
    end if;
    v_order.discount := coalesce(v_order.discount,0) + p_extra_discount;
    v_order.total := v_order.total - p_extra_discount;
  end if;

$q$ || b);
  d := replace(d, u, u || $q$
      discount=v_order.discount,
      total=v_order.total,$q$);
  drop function public.complete_public_online_order_sale(uuid,text,jsonb,text,text,text);
  execute d;
  revoke all on function public.complete_public_online_order_sale(uuid,text,jsonb,text,text,text,numeric) from public, anon, service_role;
  grant execute on function public.complete_public_online_order_sale(uuid,text,jsonb,text,text,text,numeric) to authenticated;
end
$mig$;
