-- Applied to sfpaxlsarbnemzpzwylt on 29 Dec 2026 (tested first in a rolled-back run).
-- A website order's cloud legacy_data has no sale id (or items, totals...). The sale merge started from it,
-- so a later change (e.g. a payment) failed with "Sale ID is required" and blocked the phone's upload queue.
-- Start from the phone's base, overlaid with the cloud columns and legacy_data, and always keep the id.
do $m$
declare def text; fixed text;
begin
 def:=pg_get_functiondef('public.burhan_sync_commit_sale_auto_merge'::regproc);
 fixed:=replace(def,$a$v_current_sale:=coalesce(v_current->'legacy_data','{}'::jsonb);$a$,
 $n$v_current_sale:=p_base_sale
   || jsonb_strip_nulls(jsonb_build_object('date',v_current->'date','subtotal',v_current->'subtotal','discount',v_current->'discount',
        'surplus',v_current->'surplus','total',v_current->'total','paid',v_current->'paid','balance',v_current->'balance',
        'method',v_current->'method','customer',v_current->'customer','phone',v_current->'phone','dueDate',v_current->'due_date',
        'cancelled',v_current->'cancelled','receiptNo',v_current->'receipt_no','status',v_current->'status'))
   || coalesce(v_current->'legacy_data','{}'::jsonb)
   || jsonb_build_object('id',v_sale_id);$n$);
 if fixed=def then raise exception 'Expected line not found; nothing changed'; end if;
 execute fixed;
end $m$;
