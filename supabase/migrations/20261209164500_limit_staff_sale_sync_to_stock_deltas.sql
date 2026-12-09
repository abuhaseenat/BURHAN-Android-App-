CREATE OR REPLACE FUNCTION public.burhan_sync_write_product(p_business_id uuid, p_record_id text, p_operation text, p_after_change_id bigint, p_base_record jsonb, p_record jsonb, p_operation_ids text[], p_device_id text DEFAULT NULL::text, p_change_kind text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_current jsonb;
  v_merged jsonb;
  v_base_legacy jsonb;
  v_desired_legacy jsonb;
  v_current_legacy jsonb;
  v_merged_legacy jsonb;
  v_key text;
  v_base_has boolean;
  v_desired_has boolean;
  v_current_has boolean;
  v_local_changed boolean;
  v_cloud_changed boolean;
  v_base_value jsonb;
  v_desired_value jsonb;
  v_current_value jsonb;
  v_delta numeric := 0;
  v_next_qty numeric := 0;
  v_conflicts jsonb := '[]'::jsonb;
  v_latest_change bigint := 0;
  v_applied integer := 0;
  v_expected integer := 0;
  v_update_columns text;
  v_rows integer;
  v_photo_revision_changed boolean := false;
  v_base_variants jsonb;
  v_desired_variants jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_business_id is null or not exists (
    select 1 from public.business_members bm
    where bm.business_id=p_business_id and bm.user_id=auth.uid() and bm.is_active=true
  ) then raise exception 'Active business membership required'; end if;
  if p_operation not in ('INSERT','UPDATE','DELETE') then raise exception 'Unsupported product sync operation'; end if;
  if p_record_id is null or btrim(p_record_id)='' then raise exception 'Product ID is required'; end if;
  if coalesce(cardinality(p_operation_ids),0)=0 then raise exception 'Sync operation IDs are required'; end if;
  if p_operation<>'DELETE' and (
    jsonb_typeof(coalesce(p_record,'null'::jsonb))<>'object'
    or p_record->>'id' is distinct from p_record_id
    or p_record->>'business_id' is distinct from p_business_id::text
  ) then raise exception 'Product identity does not match the active business'; end if;

  if p_operation='DELETE' then
    if not private.is_business_owner(p_business_id) then raise exception 'Only the owner can delete cloud products'; end if;
  elsif private.is_business_owner(p_business_id) then
    null;
  elsif p_change_kind='sale'
    and private.has_business_permission(p_business_id,'sales.create')
    and private.has_business_permission(p_business_id,'products.read') then
    null;
  elsif p_change_kind='sale_reversal'
    and private.has_business_permission(p_business_id,'sales.update')
    and private.has_business_permission(p_business_id,'products.read') then
    null;
  elsif private.has_business_permission(p_business_id,'products.write')
    and private.has_business_permission(p_business_id,'products.read') then
    null;
  else
    raise exception 'Required product or sale stock permission is missing';
  end if;

  select count(*) into v_applied
  from public.business_sync_applied_operations a
  where a.business_id=p_business_id and a.operation_id=any(p_operation_ids);
  v_expected := cardinality(p_operation_ids);
  if v_applied=v_expected then
    return jsonb_build_object('ok',true,'already_applied',true,'record_id',p_record_id);
  elsif v_applied>0 then
    raise exception 'Partial product operation acknowledgement; manual integrity review is required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text||':products:'||p_record_id,0));
  -- Recheck after acquiring the product lock so concurrent retries of the same
  -- journal operation cannot apply the same stock delta twice.
  select count(*) into v_applied
  from public.business_sync_applied_operations a
  where a.business_id=p_business_id and a.operation_id=any(p_operation_ids);
  if v_applied=v_expected then
    return jsonb_build_object('ok',true,'already_applied',true,'record_id',p_record_id);
  elsif v_applied>0 then
    raise exception 'Partial product operation acknowledgement; manual integrity review is required';
  end if;
  select to_jsonb(p) into v_current
  from public.products p where p.id=p_record_id for update;

  if v_current is not null and v_current->>'business_id' is distinct from p_business_id::text then
    raise exception 'Product ID belongs to another business';
  end if;

  if p_operation='INSERT' then
    if v_current is not null then
      return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','product_id_already_exists',
        'record_data',v_current,'remote_operation','UPDATE','change_id',0);
    end if;
    insert into public.products
    select (jsonb_populate_record(null::public.products,p_record)).*;
  elsif p_operation='DELETE' then
    if v_current is null then
      insert into public.business_sync_applied_operations(business_id,operation_id,table_name,record_id,device_id)
      select p_business_id,x,'products',p_record_id,p_device_id from unnest(p_operation_ids) x
      on conflict (business_id,operation_id) do nothing;
      return jsonb_build_object('ok',true,'already_applied',true,'record_id',p_record_id);
    end if;
    if p_base_record is null or not (v_current @> p_base_record) then
      select coalesce(max(c.change_id),0) into v_latest_change from public.business_sync_changes c
      where c.business_id=p_business_id and c.table_name='products' and c.record_id=p_record_id;
      return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','product_changed_before_delete',
        'record_data',v_current,'remote_operation','UPDATE','change_id',v_latest_change);
    end if;
    delete from public.products where business_id=p_business_id and id=p_record_id;
  else
    if v_current is null then
      select coalesce(max(c.change_id),0) into v_latest_change from public.business_sync_changes c
      where c.business_id=p_business_id and c.table_name='products' and c.record_id=p_record_id;
      return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','product_missing_in_cloud',
        'record_data',null,'remote_operation','DELETE','change_id',v_latest_change);
    end if;
    if p_base_record is null or jsonb_typeof(p_base_record)<>'object' then
      return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','product_base_snapshot_missing',
        'record_data',v_current,'remote_operation','UPDATE','change_id',0);
    end if;

    if not private.is_business_owner(p_business_id) and p_change_kind in ('sale','sale_reversal') then
      for v_key in select jsonb_object_keys(p_record) loop
        if v_key in ('id','business_id','created_at','qty','variants','legacy_data') then continue; end if;
        if p_record->v_key is distinct from p_base_record->v_key then
          raise exception 'Staff sale stock sync cannot modify non-stock product fields';
        end if;
      end loop;
      if (coalesce(p_record->'legacy_data','{}'::jsonb)-'qty'-'variants'-'updatedAt')
         is distinct from
         (coalesce(p_base_record->'legacy_data','{}'::jsonb)-'qty'-'variants'-'updatedAt') then
        raise exception 'Staff sale stock sync cannot modify product metadata';
      end if;
      select coalesce(jsonb_agg(value-'qty' order by value->>'id'),'[]'::jsonb)
        into v_base_variants
      from jsonb_array_elements(coalesce(p_base_record->'variants','[]'::jsonb)) as variants(value);
      select coalesce(jsonb_agg(value-'qty' order by value->>'id'),'[]'::jsonb)
        into v_desired_variants
      from jsonb_array_elements(coalesce(p_record->'variants','[]'::jsonb)) as variants(value);
      if v_base_variants is distinct from v_desired_variants then
        raise exception 'Staff sale stock sync can only change existing variation quantities';
      end if;
    end if;

    v_merged := v_current;
    v_base_legacy := coalesce(p_base_record->'legacy_data','{}'::jsonb);
    v_desired_legacy := coalesce(p_record->'legacy_data','{}'::jsonb);
    v_current_legacy := coalesce(v_current->'legacy_data','{}'::jsonb);
    v_merged_legacy := v_current_legacy;

    v_delta := coalesce(nullif(p_record->>'qty','')::numeric,0)
             - coalesce(nullif(p_base_record->>'qty','')::numeric,0);
    if v_delta<>0 then
      v_next_qty := coalesce(nullif(v_current->>'qty','')::numeric,0)+v_delta;
      if v_next_qty<0 then
        select coalesce(max(c.change_id),0) into v_latest_change from public.business_sync_changes c
        where c.business_id=p_business_id and c.table_name='products' and c.record_id=p_record_id;
        return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','insufficient_stock_after_concurrent_sales',
          'record_data',v_current,'remote_operation','UPDATE','change_id',v_latest_change);
      end if;
      v_merged := jsonb_set(v_merged,'{qty}',to_jsonb(v_next_qty),true);
    end if;

    for v_key in select jsonb_object_keys(p_record) loop
      if v_key in ('id','business_id','created_at','qty','legacy_data','photo_path','photos') then continue; end if;
      v_base_has := coalesce(p_base_record,'{}'::jsonb) ? v_key;
      v_desired_has := p_record ? v_key;
      v_current_has := v_current ? v_key;
      v_base_value := p_base_record->v_key;
      v_desired_value := p_record->v_key;
      v_current_value := v_current->v_key;
      v_local_changed := (v_base_has is distinct from v_desired_has) or (v_base_value is distinct from v_desired_value);
      v_cloud_changed := (v_base_has is distinct from v_current_has) or (v_base_value is distinct from v_current_value);
      if v_local_changed then
        if v_cloud_changed and ((v_current_has is distinct from v_desired_has) or (v_current_value is distinct from v_desired_value)) then
          v_conflicts := v_conflicts || jsonb_build_array(v_key);
        elsif v_desired_has then
          v_merged := jsonb_set(v_merged,array[v_key],v_desired_value,true);
        else
          v_merged := v_merged-v_key;
        end if;
      end if;
    end loop;

    for v_key in
      select key from (
        select jsonb_object_keys(v_base_legacy) as key
        union
        select jsonb_object_keys(v_desired_legacy) as key
      ) keys
    loop
      if v_key in ('id','name','category','cost','price','qty','threshold','promo','promoExpiry',
                   'onlineVisible','onlinePrice','onlineDescription','createdAt','variants','updatedAt') then
        continue;
      end if;
      v_base_has := v_base_legacy ? v_key;
      v_desired_has := v_desired_legacy ? v_key;
      v_current_has := v_current_legacy ? v_key;
      v_base_value := v_base_legacy->v_key;
      v_desired_value := v_desired_legacy->v_key;
      v_current_value := v_current_legacy->v_key;
      v_local_changed := (v_base_has is distinct from v_desired_has) or (v_base_value is distinct from v_desired_value);
      v_cloud_changed := (v_base_has is distinct from v_current_has) or (v_base_value is distinct from v_current_value);
      if v_local_changed then
        if v_cloud_changed and ((v_current_has is distinct from v_desired_has) or (v_current_value is distinct from v_desired_value)) then
          v_conflicts := v_conflicts || jsonb_build_array('legacy_data.'||v_key);
        elsif v_desired_has then
          v_merged_legacy := jsonb_set(v_merged_legacy,array[v_key],v_desired_value,true);
        else
          v_merged_legacy := v_merged_legacy-v_key;
        end if;
      end if;
    end loop;

    v_photo_revision_changed := (v_base_legacy->'photoRevision' is distinct from v_desired_legacy->'photoRevision');
    if v_photo_revision_changed then
      if p_record ? 'photo_path' then v_merged := jsonb_set(v_merged,'{photo_path}',p_record->'photo_path',true); end if;
      if p_record ? 'photos' then v_merged := jsonb_set(v_merged,'{photos}',p_record->'photos',true); end if;
    end if;
    v_merged := jsonb_set(v_merged,'{legacy_data}',v_merged_legacy,true);

    if jsonb_array_length(v_conflicts)>0 then
      select coalesce(max(c.change_id),0) into v_latest_change from public.business_sync_changes c
      where c.business_id=p_business_id and c.table_name='products' and c.record_id=p_record_id;
      return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','same_product_field_changed_on_two_devices',
        'conflicting_fields',v_conflicts,'record_data',v_current,'remote_operation','UPDATE','change_id',v_latest_change);
    end if;

    select string_agg(format('%I=EXCLUDED.%I',a.attname,a.attname),',')
      into v_update_columns
    from pg_attribute a
    where a.attrelid='public.products'::regclass
      and a.attnum>0 and not a.attisdropped and a.attgenerated=''
      and a.attname not in ('id','business_id','created_at');
    execute format(
      'insert into public.products as target select (jsonb_populate_record(null::public.products,$1)).* '||
      'on conflict (id) do update set %s where target.business_id=$2',
      v_update_columns
    ) using v_merged,p_business_id;
    get diagnostics v_rows=row_count;
    if v_rows<>1 then raise exception 'Product could not be safely updated'; end if;
  end if;

  insert into public.business_sync_applied_operations(business_id,operation_id,table_name,record_id,device_id)
  select p_business_id,x,'products',p_record_id,p_device_id from unnest(p_operation_ids) x
  on conflict (business_id,operation_id) do nothing;

  return jsonb_build_object('ok',true,'record_id',p_record_id,'merged_qty',
    case when p_operation='DELETE' then null else coalesce((select qty from public.products where business_id=p_business_id and id=p_record_id),0) end);
end;
$function$
;
revoke all on function public.burhan_sync_write_product(uuid,text,text,bigint,jsonb,jsonb,text[],text,text) from public, anon;
grant execute on function public.burhan_sync_write_product(uuid,text,text,bigint,jsonb,jsonb,text[],text,text) to authenticated;