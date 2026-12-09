-- Automatic field-level reconciliation for independent expense, POS and charging-record edits.

-- Debt child rows and sales remain on their stricter transaction-specific paths.

CREATE OR REPLACE FUNCTION public.burhan_sync_merge_changed_fields(p_base jsonb, p_local jsonb, p_remote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare v_result jsonb:=coalesce(p_remote,'{}'::jsonb); v_key text; v_base_value jsonb; v_local_value jsonb;
begin
 if jsonb_typeof(coalesce(p_base,'null'::jsonb))<>'object'
    or jsonb_typeof(coalesce(p_local,'null'::jsonb))<>'object'
    or jsonb_typeof(coalesce(p_remote,'null'::jsonb))<>'object' then
   return coalesce(p_local,'{}'::jsonb);
 end if;
 for v_key in
   select key from (select jsonb_object_keys(p_base) as key union select jsonb_object_keys(p_local) as key) keys
 loop
   if v_key in ('id','business_id','created_at','created_by') then continue; end if;
   v_base_value:=case when p_base ? v_key then p_base->v_key else null end;
   v_local_value:=case when p_local ? v_key then p_local->v_key else null end;
   if (p_base ? v_key) is distinct from (p_local ? v_key) or v_base_value is distinct from v_local_value then
     if v_key='legacy_data' and jsonb_typeof(v_base_value)='object'
       and jsonb_typeof(v_local_value)='object' and jsonb_typeof(v_result->'legacy_data')='object' then
       v_result:=jsonb_set(v_result,'{legacy_data}',
         public.burhan_sync_merge_changed_fields(v_base_value,v_local_value,v_result->'legacy_data'),true);
     elsif p_local ? v_key then
       v_result:=jsonb_set(v_result,array[v_key],v_local_value,true);
     else
       v_result:=v_result-v_key;
     end if;
   end if;
 end loop;
 return v_result;
end;
$function$


revoke all on function public.burhan_sync_merge_changed_fields(jsonb,jsonb,jsonb) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.burhan_sync_write_record(p_business_id uuid, p_table_name text, p_record_id text, p_operation text, p_after_change_id bigint, p_record jsonb, p_children jsonb, p_base_record jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_current jsonb; v_merged jsonb; v_effective_cursor bigint; v_write_permission text; v_read_permission text;
begin
 if p_table_name in ('expenses','pos_records','charging_records') and p_operation='UPDATE'
    and jsonb_typeof(coalesce(p_base_record,'null'::jsonb))='object' then
   if auth.uid() is null then raise exception 'Authentication required'; end if;
   if p_business_id is null or not exists(select 1 from public.business_members bm
      where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true) then
     raise exception 'Active business membership required';
   end if;
   v_write_permission:=case p_table_name when 'expenses' then 'expenses.write' when 'pos_records' then 'pos.write' when 'charging_records' then 'charging.write' end;
   v_read_permission:=case p_table_name when 'expenses' then 'expenses.read' when 'pos_records' then 'pos.read' when 'charging_records' then 'charging.read' end;
   if not private.is_business_owner(p_business_id) and
      (not private.has_business_permission(p_business_id,v_write_permission) or
       not private.has_business_permission(p_business_id,v_read_permission)) then
     raise exception 'Required record write and read permissions are missing';
   end if;
   if p_base_record->>'id' is distinct from p_record_id or p_base_record->>'business_id' is distinct from p_business_id::text
      or p_record->>'id' is distinct from p_record_id or p_record->>'business_id' is distinct from p_business_id::text then
     raise exception 'Base or desired record identity does not match the active business';
   end if;
   perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':'||p_table_name||':'||p_record_id,0));
   execute format('select to_jsonb(t) from public.%I t where t.business_id=$1 and t.id::text=$2 for update',p_table_name)
     into v_current using p_business_id,p_record_id;
   if v_current is null then
     return jsonb_build_object('ok',false,'conflict',true,'record_data',null,'remote_operation','DELETE','change_id',0);
   end if;
   v_merged:=public.burhan_sync_merge_changed_fields(p_base_record,p_record,v_current);
   select coalesce(max(c.change_id),0) into v_effective_cursor
     from public.business_sync_changes c
     where c.business_id=p_business_id and c.table_name=p_table_name and c.record_id=p_record_id;
   return public.burhan_sync_write_record(p_business_id,p_table_name,p_record_id,p_operation,
     greatest(coalesce(p_after_change_id,0),v_effective_cursor),v_merged,coalesce(p_children,'[]'::jsonb));
 end if;
 return public.burhan_sync_write_record(p_business_id,p_table_name,p_record_id,p_operation,
   p_after_change_id,p_record,coalesce(p_children,'[]'::jsonb));
end;
$function$


revoke all on function public.burhan_sync_write_record(uuid,text,text,text,bigint,jsonb,jsonb,jsonb) from public, anon;

grant execute on function public.burhan_sync_write_record(uuid,text,text,text,bigint,jsonb,jsonb,jsonb) to authenticated;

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
      v_result:=public.burhan_sync_commit_sale_guard(p_business_id,v_payload->'sale',coalesce(v_payload->'items','[]'::jsonb),coalesce(v_payload->'payments','[]'::jsonb),v_after_change_id,coalesce(v_payload->>'operation','INSERT'));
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


revoke all on function public.burhan_sync_execute_batch(uuid,jsonb) from public, anon;

grant execute on function public.burhan_sync_execute_batch(uuid,jsonb) to authenticated;