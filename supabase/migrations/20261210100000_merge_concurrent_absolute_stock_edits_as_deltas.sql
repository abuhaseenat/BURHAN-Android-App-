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
  v_current_variants jsonb;
  v_merged_variants jsonb;
  v_base_variant jsonb;
  v_desired_variant jsonb;
  v_current_variant jsonb;
  v_variant_result jsonb;
  v_variant_id text;
  v_variant_key text;
  v_variant_delta numeric;
  v_variant_next_qty numeric;
  v_variant_base_has boolean;
  v_variant_desired_has boolean;
  v_variant_current_has boolean;
  v_variant_local_changed boolean;
  v_variant_cloud_changed boolean;
  v_variant_base_value jsonb;
  v_variant_desired_value jsonb;
  v_variant_current_value jsonb;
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
    if not private.is_business_owner(p_business_id) and p_change_kind='sale' and v_delta>=0 then
      raise exception 'A staff sale stock update must reduce product quantity';
    end if;
    if not private.is_business_owner(p_business_id) and p_change_kind='sale_reversal' and v_delta<=0 then
      raise exception 'A staff sale reversal must restore product quantity';
    end if;
    if v_delta<>0 then
      if p_change_kind='absolute' then
        -- Rebase a concurrent absolute count edit as its intended stock adjustment delta.
        if coalesce((v_current->>'qty')::numeric,0)=coalesce((p_record->>'qty')::numeric,0) then
          null;
        elsif coalesce((v_current->>'qty')::numeric,0)=coalesce((p_base_record->>'qty')::numeric,0) then
          v_merged := jsonb_set(v_merged,'{qty}',p_record->'qty',true);
        else
          v_next_qty := coalesce((v_current->>'qty')::numeric,0)+v_delta;
          if v_next_qty<0 then
            select coalesce(max(c.change_id),0) into v_latest_change from public.business_sync_changes c
            where c.business_id=p_business_id and c.table_name='products' and c.record_id=p_record_id;
            return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','insufficient_stock_after_concurrent_sales',
              'record_data',v_current,'remote_operation','UPDATE','change_id',v_latest_change);
          end if;
          v_merged := jsonb_set(v_merged,'{qty}',to_jsonb(v_next_qty),true);
        end if;
      else
        v_next_qty := coalesce(nullif(v_current->>'qty','')::numeric,0)+v_delta;
        if v_next_qty<0 then
          select coalesce(max(c.change_id),0) into v_latest_change from public.business_sync_changes c
          where c.business_id=p_business_id and c.table_name='products' and c.record_id=p_record_id;
          return jsonb_build_object('ok',false,'conflict',true,'conflict_reason','insufficient_stock_after_concurrent_sales',
            'record_data',v_current,'remote_operation','UPDATE','change_id',v_latest_change);
        end if;
        v_merged := jsonb_set(v_merged,'{qty}',to_jsonb(v_next_qty),true);
      end if;
    end if;

    v_base_variants := coalesce(p_base_record->'variants','[]'::jsonb);
    v_desired_variants := coalesce(p_record->'variants','[]'::jsonb);
    v_current_variants := coalesce(v_current->'variants','[]'::jsonb);
    v_merged_variants := v_current_variants;
    if exists (
      select 1 from (
        select value from jsonb_array_elements(v_base_variants)
        union all select value from jsonb_array_elements(v_desired_variants)
        union all select value from jsonb_array_elements(v_current_variants)
      ) all_variants where nullif(value->>'id','') is null
    ) then
      if v_desired_variants is distinct from v_base_variants then
        -- Legacy variants without stable IDs use local-last-write-wins.
        v_merged_variants := v_desired_variants;
      end if;
    else
      for v_variant_id in
        select variant_id from (
          select value->>'id' as variant_id from jsonb_array_elements(v_base_variants)
          union
          select value->>'id' as variant_id from jsonb_array_elements(v_desired_variants)
        ) ids
      loop
        select value into v_base_variant from jsonb_array_elements(v_base_variants) where value->>'id'=v_variant_id limit 1;
        select value into v_desired_variant from jsonb_array_elements(v_desired_variants) where value->>'id'=v_variant_id limit 1;
        select value into v_current_variant from jsonb_array_elements(v_current_variants) where value->>'id'=v_variant_id limit 1;

        if v_base_variant is null and v_desired_variant is not null then
          if v_current_variant is null then
            v_merged_variants := v_merged_variants || jsonb_build_array(v_desired_variant);
          elsif not (v_current_variant @> v_desired_variant) then
            select coalesce(jsonb_agg(case when value->>'id'=v_variant_id then v_desired_variant else value end order by ordinality),'[]'::jsonb)
              into v_merged_variants
            from jsonb_array_elements(v_merged_variants) with ordinality;
          end if;
        elsif v_base_variant is not null and v_desired_variant is null then
          if v_current_variant is not null then
            -- An explicit local variant deletion wins over a concurrent metadata edit.
            select coalesce(jsonb_agg(value order by ordinality),'[]'::jsonb) into v_merged_variants
            from jsonb_array_elements(v_merged_variants) with ordinality
            where value->>'id'<>v_variant_id;
          end if;
        elsif v_base_variant is not null and v_desired_variant is not null then
          if v_current_variant is null then
            -- Recreate a locally edited variation if another device removed it.
            v_merged_variants := v_merged_variants || jsonb_build_array(v_desired_variant);
          else
            v_variant_result := v_current_variant;
            v_variant_delta := coalesce(nullif(v_desired_variant->>'qty','')::numeric,0)
                             - coalesce(nullif(v_base_variant->>'qty','')::numeric,0);
            if not private.is_business_owner(p_business_id) and p_change_kind='sale' and v_variant_delta>0 then
              raise exception 'A staff sale cannot increase variation stock';
            end if;
            if not private.is_business_owner(p_business_id) and p_change_kind='sale_reversal' and v_variant_delta<0 then
              raise exception 'A staff sale reversal cannot reduce variation stock';
            end if;
            if v_variant_delta<>0 then
              if p_change_kind='absolute' then
                -- Rebase a concurrent variation count edit as its intended adjustment delta.
                if coalesce((v_current_variant->>'qty')::numeric,0)=coalesce((v_desired_variant->>'qty')::numeric,0) then
                  null;
                elsif coalesce((v_current_variant->>'qty')::numeric,0)=coalesce((v_base_variant->>'qty')::numeric,0) then
                  v_variant_result := jsonb_set(v_variant_result,'{qty}',v_desired_variant->'qty',true);
                else
                  v_variant_next_qty := coalesce((v_current_variant->>'qty')::numeric,0)+v_variant_delta;
                  if v_variant_next_qty<0 then
                    v_conflicts := v_conflicts || jsonb_build_array('variants.'||v_variant_id||'.insufficient_stock');
                  else
                    v_variant_result := jsonb_set(v_variant_result,'{qty}',to_jsonb(v_variant_next_qty),true);
                  end if;
                end if;
              else
                v_variant_next_qty := coalesce(nullif(v_current_variant->>'qty','')::numeric,0)+v_variant_delta;
                if v_variant_next_qty<0 then
                  v_conflicts := v_conflicts || jsonb_build_array('variants.'||v_variant_id||'.insufficient_stock');
                else
                  v_variant_result := jsonb_set(v_variant_result,'{qty}',to_jsonb(v_variant_next_qty),true);
                end if;
              end if;
            end if;
            for v_variant_key in
              select key from (
                select jsonb_object_keys(v_base_variant) as key
                union
                select jsonb_object_keys(v_desired_variant) as key
              ) variant_keys
            loop
              if v_variant_key in ('id','qty') then continue; end if;
              v_variant_base_has := v_base_variant ? v_variant_key;
              v_variant_desired_has := v_desired_variant ? v_variant_key;
              v_variant_current_has := v_current_variant ? v_variant_key;
              v_variant_base_value := v_base_variant->v_variant_key;
              v_variant_desired_value := v_desired_variant->v_variant_key;
              v_variant_current_value := v_current_variant->v_variant_key;
              v_variant_local_changed := (v_variant_base_has is distinct from v_variant_desired_has) or
                (v_variant_base_value is distinct from v_variant_desired_value);
              v_variant_cloud_changed := (v_variant_base_has is distinct from v_variant_current_has) or
                (v_variant_base_value is distinct from v_variant_current_value);
              if v_variant_local_changed then
                -- Descriptive variation fields use local-last-write-wins.
                if v_variant_desired_has then
                  v_variant_result := jsonb_set(v_variant_result,array[v_variant_key],v_variant_desired_value,true);
                else
                  v_variant_result := v_variant_result-v_variant_key;
                end if;
              end if;
            end loop;
            select coalesce(jsonb_agg(case when value->>'id'=v_variant_id then v_variant_result else value end order by ordinality),'[]'::jsonb)
              into v_merged_variants
            from jsonb_array_elements(v_merged_variants) with ordinality;
          end if;
        end if;
      end loop;
    end if;
    v_merged := jsonb_set(v_merged,'{variants}',v_merged_variants,true);

    for v_key in select jsonb_object_keys(p_record) loop
      if v_key in ('id','business_id','created_at','qty','variants','legacy_data','photo_path','photos') then continue; end if;
      v_base_has := coalesce(p_base_record,'{}'::jsonb) ? v_key;
      v_desired_has := p_record ? v_key;
      v_current_has := v_current ? v_key;
      v_base_value := p_base_record->v_key;
      v_desired_value := p_record->v_key;
      v_current_value := v_current->v_key;
      v_local_changed := (v_base_has is distinct from v_desired_has) or (v_base_value is distinct from v_desired_value);
      v_cloud_changed := (v_base_has is distinct from v_current_has) or (v_base_value is distinct from v_current_value);
      if v_local_changed then
        -- Product descriptive fields use local-last-write-wins; stock is handled above.
        if v_desired_has then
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
        -- Preserve locally edited legacy metadata while retaining unrelated cloud fields.
        if v_desired_has then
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
      return jsonb_build_object('ok',false,'conflict',true,
        'conflict_reason',case when exists(select 1 from jsonb_array_elements_text(v_conflicts) f(value) where f.value like '%.insufficient_stock')
          then 'insufficient_stock_after_concurrent_sales' else 'same_product_field_changed_on_two_devices' end,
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
