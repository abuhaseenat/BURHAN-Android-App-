-- Ordered, per-operation sync batch. Each receipt is committed atomically with its record change.
create or replace function public.burhan_sync_execute_batch(
  p_business_id uuid,
  p_commands jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_command jsonb;
  v_payload jsonb;
  v_command_id uuid;
  v_command_type text;
  v_hash text;
  v_receipt public.business_sync_command_receipts%rowtype;
  v_result jsonb;
  v_results jsonb := '[]'::jsonb;
  v_table text;
  v_record_id text;
  v_operation text;
  v_after_change_id bigint;
  v_new_change_id bigint;
  v_key text;
  v_record_cursors jsonb := '{}'::jsonb;
  v_stopped boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null then raise exception 'Business identifier is required'; end if;
  if not exists (
    select 1 from public.business_members bm
    where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true
  ) then raise exception 'Active business membership required'; end if;
  if jsonb_typeof(coalesce(p_commands,'null'::jsonb)) <> 'array'
     or jsonb_array_length(p_commands)=0
     or jsonb_array_length(p_commands)>100 then
    raise exception 'Sync batch must contain between 1 and 100 commands';
  end if;

  -- Serialise a business batch so retries cannot interleave the same local command sequence.
  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':sync-v2-batch',0));

  for v_command in select value from jsonb_array_elements(p_commands) loop
    v_command_id := nullif(v_command->>'operation_id','')::uuid;
    v_command_type := v_command->>'command_type';
    v_payload := v_command->'payload';
    if v_command_id is null or v_command_type is null
       or v_command_type not in ('record_write','sale_commit','product_write')
       or jsonb_typeof(coalesce(v_payload,'null'::jsonb)) <> 'object' then
      raise exception 'Invalid sync command in batch';
    end if;

    v_hash := md5(v_payload::text);
    select * into v_receipt
    from public.business_sync_command_receipts r
    where r.business_id=p_business_id and r.command_id=v_command_id
    for update;

    if found then
      if v_receipt.command_type<>v_command_type or v_receipt.payload_hash<>v_hash then
        raise exception 'A sync operation identifier was reused with a different payload';
      end if;
      v_results := v_results || jsonb_build_array(
        v_receipt.result || jsonb_build_object('operation_id',v_command_id,'replayed',true)
      );
      continue;
    end if;

    v_table := null;
    v_record_id := null;
    v_operation := v_payload->>'operation';
    if v_command_type='sale_commit' then
      v_record_id := nullif(v_payload->'sale'->>'id','');
      v_key := 'sales:'||coalesce(v_record_id,'');
    elsif v_command_type='product_write' then
      v_table := 'products';
      v_record_id := v_payload->>'record_id';
      v_key := v_table||':'||coalesce(v_record_id,'');
    else
      v_table := v_payload->>'table_name';
      v_record_id := v_payload->>'record_id';
      v_key := coalesce(v_table,'')||':'||coalesce(v_record_id,'');
    end if;
    if v_record_id is null or v_record_id='' then raise exception 'Sync operation is missing its record identifier'; end if;

    v_after_change_id := coalesce(nullif(v_payload->>'after_change_id','')::bigint,0);
    if v_record_cursors ? v_key then
      v_after_change_id := greatest(v_after_change_id,(v_record_cursors->>v_key)::bigint);
    end if;
    v_payload := jsonb_set(v_payload,'{after_change_id}',to_jsonb(v_after_change_id),true);

    if v_command_type='sale_commit' then
      v_result := public.burhan_sync_commit_sale_guard(
        p_business_id,v_payload->'sale',coalesce(v_payload->'items','[]'::jsonb),
        coalesce(v_payload->'payments','[]'::jsonb),v_after_change_id,
        coalesce(v_payload->>'operation','INSERT')
      );
    elsif v_command_type='product_write' then
      v_result := public.burhan_sync_write_product(
        p_business_id,v_record_id,v_operation,v_after_change_id,
        v_payload->'base_record',v_payload->'record',array[v_command_id::text],
        nullif(v_payload->>'device_id',''),nullif(v_payload->>'change_kind','')
      );
    else
      v_result := public.burhan_sync_write_record(
        p_business_id,v_table,v_record_id,v_operation,v_after_change_id,
        coalesce(v_payload->'record','{}'::jsonb),coalesce(v_payload->'children','[]'::jsonb)
      );
    end if;

    if coalesce((v_result->>'conflict')::boolean,false) then
      v_results := v_results || jsonb_build_array(
        v_result || jsonb_build_object('operation_id',v_command_id,'replayed',false)
      );
      v_stopped := true;
      exit;
    end if;

    insert into public.business_sync_command_receipts
      (business_id,command_id,command_type,payload_hash,result)
    values
      (p_business_id,v_command_id,v_command_type,v_hash,coalesce(v_result,'{}'::jsonb));

    -- Capture this transaction's latest event for this record. The underlying RPC
    -- holds the record advisory lock until this transaction ends, so another writer
    -- cannot slip a same-record event between the write and this read.
    if v_command_type='sale_commit' then
      select coalesce(max(c.change_id),v_after_change_id) into v_new_change_id
      from public.business_sync_changes c
      where c.business_id=p_business_id
        and ((c.table_name='sales' and c.record_id=v_record_id)
          or (c.table_name in ('sale_items','sale_payments') and c.record_data->>'sale_id'=v_record_id));
    elsif v_command_type='record_write' and v_table='debts' then
      select coalesce(max(c.change_id),v_after_change_id) into v_new_change_id
      from public.business_sync_changes c
      where c.business_id=p_business_id
        and ((c.table_name='debts' and c.record_id=v_record_id)
          or (c.table_name='debt_payments' and c.record_data->>'debt_id'=v_record_id));
    else
      select coalesce(max(c.change_id),v_after_change_id) into v_new_change_id
      from public.business_sync_changes c
      where c.business_id=p_business_id and c.table_name=v_table and c.record_id=v_record_id;
    end if;
    v_record_cursors := jsonb_set(v_record_cursors,array[v_key],to_jsonb(v_new_change_id),true);
    v_results := v_results || jsonb_build_array(
      coalesce(v_result,'{}'::jsonb) || jsonb_build_object('operation_id',v_command_id,'replayed',false)
    );
  end loop;

  return jsonb_build_object('results',v_results,'stopped_on_conflict',v_stopped);
end;
$function$;
revoke all on function public.burhan_sync_execute_batch(uuid,jsonb) from public,anon;
grant execute on function public.burhan_sync_execute_batch(uuid,jsonb) to authenticated;