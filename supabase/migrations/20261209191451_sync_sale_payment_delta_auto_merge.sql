-- Merge concurrent sale summary/payment deltas without overwriting unrelated remote sale fields.

-- Sale item/payment child edits and cancellation transitions retain the strict guarded path.

CREATE OR REPLACE FUNCTION public.burhan_sync_commit_sale_auto_merge(p_business_id uuid, p_sale jsonb, p_items jsonb, p_payments jsonb, p_after_change_id bigint, p_operation text, p_base_sale jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_sale_id text; v_current jsonb; v_current_sale jsonb; v_merged_sale jsonb;
 v_latest_change bigint; v_child_change bigint; v_effective_cursor bigint;
 v_base_items jsonb; v_desired_items jsonb; v_base_payments jsonb; v_desired_payments jsonb;
 v_paid_delta numeric:=0; v_current_paid numeric:=0; v_total numeric:=0; v_new_paid numeric:=0;
begin
 if p_operation<>'UPDATE' or jsonb_typeof(coalesce(p_base_sale,'null'::jsonb))<>'object' then
   return public.burhan_sync_commit_sale_guard(p_business_id,p_sale,p_items,p_payments,p_after_change_id,p_operation);
 end if;
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_business_id is null or not exists(select 1 from public.business_members bm
   where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true) then
   raise exception 'Active business membership required';
 end if;
 v_sale_id:=nullif(p_sale->>'id','');
 if v_sale_id is null or p_base_sale->>'id' is distinct from v_sale_id then
   raise exception 'Sale base snapshot does not match the sale';
 end if;
 if not private.is_business_owner(p_business_id) and not private.has_business_permission(p_business_id,'sales.update') then
   raise exception 'Active sales update permission required';
 end if;
 v_base_items:=coalesce(p_base_sale->'items','[]'::jsonb);
 v_desired_items:=coalesce(p_sale->'items',p_items,'[]'::jsonb);
 v_base_payments:=coalesce(p_base_sale->'paymentBreakdown',p_base_sale->'payments','[]'::jsonb);
 v_desired_payments:=coalesce(p_sale->'paymentBreakdown',p_sale->'payments',p_payments,'[]'::jsonb);
 if v_base_items is distinct from v_desired_items
    or v_base_payments is distinct from v_desired_payments
    or coalesce((p_base_sale->>'cancelled')::boolean,false) is distinct from coalesce((p_sale->>'cancelled')::boolean,false) then
   return public.burhan_sync_commit_sale_guard(p_business_id,p_sale,p_items,p_payments,p_after_change_id,p_operation);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':sales:'||v_sale_id,0));
 select to_jsonb(s) into v_current from public.sales s
  where s.business_id=p_business_id and s.id=v_sale_id for update;
 if v_current is null then
   return jsonb_build_object('ok',false,'conflict',true,'record_data',null,'remote_operation','DELETE','change_id',0);
 end if;
 if not private.is_business_owner(p_business_id) and v_current->>'created_by' is distinct from auth.uid()::text then
   raise exception 'Sale belongs to another user or is a legacy record';
 end if;
 v_current_sale:=coalesce(v_current->'legacy_data','{}'::jsonb);
 if coalesce((v_current_sale->>'cancelled')::boolean,false) then
   return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','sale_already_cancelled',
     'record_data',v_current,'remote_operation','UPDATE','change_id',0);
 end if;
 select max(c.change_id) into v_latest_change from public.business_sync_changes c
  where c.business_id=p_business_id and c.table_name='sales' and c.record_id=v_sale_id
    and c.change_id>coalesce(p_after_change_id,0);
 select max(c.change_id) into v_child_change from public.business_sync_changes c
  where c.business_id=p_business_id and c.table_name in ('sale_items','sale_payments')
    and c.record_data->>'sale_id'=v_sale_id and c.change_id>coalesce(p_after_change_id,0);
 if v_child_change is not null then
   return public.burhan_sync_commit_sale_guard(p_business_id,p_sale,p_items,p_payments,p_after_change_id,p_operation);
 end if;
 v_merged_sale:=public.burhan_sync_merge_changed_fields(p_base_sale,p_sale,v_current_sale);
 v_paid_delta:=coalesce(nullif(p_sale->>'paid','')::numeric,0)-coalesce(nullif(p_base_sale->>'paid','')::numeric,0);
 if v_paid_delta<>0 then
   v_current_paid:=coalesce(nullif(v_current_sale->>'paid','')::numeric,nullif(v_current->>'paid','')::numeric,0);
   v_total:=coalesce(nullif(v_merged_sale->>'total','')::numeric,nullif(v_current->>'total','')::numeric,0);
   v_new_paid:=v_current_paid+v_paid_delta;
   if v_new_paid<0 or v_new_paid>v_total then
     return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','sale_payment_balance_changed_concurrently',
       'record_data',v_current,'remote_operation','UPDATE','change_id',coalesce(v_latest_change,0));
   end if;
   v_merged_sale:=jsonb_set(v_merged_sale,'{paid}',to_jsonb(v_new_paid),true);
   v_merged_sale:=jsonb_set(v_merged_sale,'{balance}',to_jsonb(v_total-v_new_paid),true);
 end if;
 select coalesce(max(c.change_id),coalesce(p_after_change_id,0)) into v_effective_cursor
  from public.business_sync_changes c
  where c.business_id=p_business_id and (
    (c.table_name='sales' and c.record_id=v_sale_id) or
    (c.table_name in ('sale_items','sale_payments') and c.record_data->>'sale_id'=v_sale_id)
  );
 return public.burhan_sync_commit_sale_guard(
   p_business_id,v_merged_sale,
   case when jsonb_typeof(v_merged_sale->'items')='array' then v_merged_sale->'items' else coalesce(p_items,'[]'::jsonb) end,
   case when jsonb_typeof(v_merged_sale->'paymentBreakdown')='array' then v_merged_sale->'paymentBreakdown'
        when jsonb_typeof(v_merged_sale->'payments')='array' then v_merged_sale->'payments'
        else coalesce(p_payments,'[]'::jsonb) end,
   greatest(coalesce(p_after_change_id,0),coalesce(v_effective_cursor,0)),p_operation
 );
end;
$function$
;

revoke all on function public.burhan_sync_commit_sale_auto_merge(uuid,jsonb,jsonb,jsonb,bigint,text,jsonb) from public, anon;

grant execute on function public.burhan_sync_commit_sale_auto_merge(uuid,jsonb,jsonb,jsonb,bigint,text,jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.burhan_sync_execute_batch(p_business_id uuid, p_commands jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_command jsonb; v_payload jsonb; v_command_id uuid; v_command_type text;
  v_hash text; v_receipt public.business_sync_command_receipts%rowtype; v_result jsonb;
  v_stored_result jsonb; v_results jsonb:='[]'::jsonb; v_table text;
  v_record_id text; v_operation text; v_after_change_id bigint;
  v_new_change_id bigint; v_key text; v_record_cursors jsonb:='{}'::jsonb;

begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null then raise exception 'Business identifier is required'; end if;
  if not exists(select 1 from public.business_members bm where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true) then raise exception 'Active business membership required'; end if;
  if jsonb_typeof(coalesce(p_commands,'null'::jsonb))<>'array' or jsonb_array_length(p_commands)=0 or jsonb_array_length(p_commands)>100 then raise exception 'Sync batch must contain between 1 and 100 commands'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':sync-v2-batch',0));
  for v_command in select value from jsonb_array_elements(p_commands) loop
    v_command_id:=nullif(v_command->>'operation_id','')::uuid;
    v_command_type:=v_command->>'command_type';
    v_payload:=v_command->'payload';
    if v_command_id is null or v_command_type is null or v_command_type not in ('record_write','sale_commit','product_write') or jsonb_typeof(coalesce(v_payload,'null'::jsonb))<>'object' then raise exception 'Invalid sync command in batch'; end if;
    v_table:=null; v_record_id:=null; v_operation:=v_payload->>'operation';
    if v_command_type='sale_commit' then
      v_record_id:=nullif(v_payload->'sale'->>'id',''); v_key:='sales:'||coalesce(v_record_id,'');
    elsif v_command_type='product_write' then
      v_table:='products'; v_record_id:=v_payload->>'record_id'; v_key:=v_table||':'||coalesce(v_record_id,'');
    else
      v_table:=v_payload->>'table_name'; v_record_id:=v_payload->>'record_id'; v_key:=coalesce(v_table,'')||':'||coalesce(v_record_id,'');
    end if;
    if v_record_id is null or v_record_id='' then raise exception 'Sync operation is missing its record identifier'; end if;

    -- The cursor is transport metadata, not part of the operation's identity.
    v_hash:=md5((v_payload-'after_change_id')::text);
    select * into v_receipt from public.business_sync_command_receipts r where r.business_id=p_business_id and r.command_id=v_command_id for update;
    if found then
      if v_receipt.command_type<>v_command_type or v_receipt.payload_hash<>v_hash then raise exception 'A sync operation identifier was reused with a different payload'; end if;
      if nullif(v_receipt.result->>'accepted_change_id','') is not null then
        v_record_cursors:=jsonb_set(v_record_cursors,array[v_key],to_jsonb((v_receipt.result->>'accepted_change_id')::bigint),true);
      end if;
      v_results:=v_results||jsonb_build_array(v_receipt.result||jsonb_build_object('operation_id',v_command_id,'replayed',true));
      continue;
    end if;

    v_after_change_id:=coalesce(nullif(v_payload->>'after_change_id','')::bigint,0);
    if v_record_cursors ? v_key then v_after_change_id:=greatest(v_after_change_id,(v_record_cursors->>v_key)::bigint); end if;
    v_payload:=jsonb_set(v_payload,'{after_change_id}',to_jsonb(v_after_change_id),true);
    if v_command_type='sale_commit' then
      v_result:=public.burhan_sync_commit_sale_auto_merge(p_business_id,v_payload->'sale',coalesce(v_payload->'items','[]'::jsonb),coalesce(v_payload->'payments','[]'::jsonb),v_after_change_id,coalesce(v_payload->>'operation','INSERT'),v_payload->'base_sale');
    elsif v_command_type='product_write' then
      v_result:=public.burhan_sync_write_product(p_business_id,v_record_id,v_operation,v_after_change_id,v_payload->'base_record',v_payload->'record',array[v_command_id::text],nullif(v_payload->>'device_id',''),nullif(v_payload->>'change_kind',''));
    else
      v_result:=public.burhan_sync_write_record(p_business_id,v_table,v_record_id,v_operation,v_after_change_id,coalesce(v_payload->'record','{}'::jsonb),coalesce(v_payload->'children','[]'::jsonb),v_payload->'base_record');
    end if;
    if coalesce((v_result->>'conflict')::boolean,false) then
      raise exception using message='BURHAN_SYNC_CONFLICT', detail=v_result::text;
    end if;

    if v_command_type='sale_commit' then
      select coalesce(max(c.change_id),v_after_change_id) into v_new_change_id from public.business_sync_changes c where c.business_id=p_business_id and ((c.table_name='sales' and c.record_id=v_record_id) or (c.table_name in ('sale_items','sale_payments') and c.record_data->>'sale_id'=v_record_id));
    elsif v_command_type='record_write' and v_table='debts' then
      select coalesce(max(c.change_id),v_after_change_id) into v_new_change_id from public.business_sync_changes c where c.business_id=p_business_id and ((c.table_name='debts' and c.record_id=v_record_id) or (c.table_name='debt_payments' and c.record_data->>'debt_id'=v_record_id));
    else
      select coalesce(max(c.change_id),v_after_change_id) into v_new_change_id from public.business_sync_changes c where c.business_id=p_business_id and c.table_name=v_table and c.record_id=v_record_id;
    end if;
    v_stored_result:=coalesce(v_result,'{}'::jsonb)||jsonb_build_object('accepted_change_id',v_new_change_id);
    insert into public.business_sync_command_receipts(business_id,command_id,command_type,payload_hash,result) values(p_business_id,v_command_id,v_command_type,v_hash,v_stored_result);
    v_record_cursors:=jsonb_set(v_record_cursors,array[v_key],to_jsonb(v_new_change_id),true);
    v_results:=v_results||jsonb_build_array(v_stored_result||jsonb_build_object('operation_id',v_command_id,'replayed',false));
  end loop;
  return jsonb_build_object('results',v_results,'stopped_on_conflict',false);
end;
$function$
;

revoke all on function public.burhan_sync_execute_batch(uuid,jsonb) from public, anon;

grant execute on function public.burhan_sync_execute_batch(uuid,jsonb) to authenticated;
