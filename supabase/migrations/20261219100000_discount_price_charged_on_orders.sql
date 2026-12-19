-- Discount price (owner 2026-12-19): the owner types the price the customer pays.
-- Stored in products.legacy_data: dealPrice (number), wasUntil ('YYYY-MM-DD' or '' = no end).
-- While live (lower than the normal online price, end day not passed in Lagos time) website orders
-- are charged the discount price. After the end day the normal price comes back by itself.
create or replace function public.burhan_effective_online_price(p_online_price numeric, p_price numeric, p_legacy jsonb)
returns numeric
language plpgsql
stable
set search_path to ''
as $$
declare
  v_normal numeric := coalesce(p_online_price, p_price, 0);
  v_deal numeric;
  v_until text := coalesce(p_legacy->>'wasUntil', '');
begin
  begin
    v_deal := nullif(p_legacy->>'dealPrice', '')::numeric;
  exception when others then
    v_deal := null;
  end;
  if v_deal is not null and v_deal > 0 and v_deal < v_normal
     and (v_until = '' or (v_until ~ '^\d{4}-\d{2}-\d{2}$' and (now() at time zone 'Africa/Lagos')::date <= v_until::date)) then
    return v_deal;
  end if;
  return v_normal;
end;
$$;
revoke all on function public.burhan_effective_online_price(numeric, numeric, jsonb) from public, anon, authenticated;

-- Website orders use the same rule (both price lines in create_public_online_order).
do $do$
declare
  v_def text;
  v_old text := 'v_price := coalesce(v_product.online_price, v_product.price, 0);';
  v_new text := 'v_price := public.burhan_effective_online_price(v_product.online_price, v_product.price, v_product.legacy_data);';
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'create_public_online_order';
  if v_def is null then raise exception 'create_public_online_order not found'; end if;
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 2 then
    if position(v_new in v_def) > 0 then return; end if; -- already done
    raise exception 'create_public_online_order price lines not found as expected';
  end if;
  execute replace(v_def, v_old, v_new);
end
$do$;
