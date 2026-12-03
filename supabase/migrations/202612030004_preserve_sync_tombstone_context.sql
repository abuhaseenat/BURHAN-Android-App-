create or replace function private.capture_business_sync_change()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare _row jsonb; _business_id uuid; _record_id text;
begin
  if TG_OP = 'DELETE' then _row := to_jsonb(OLD); else _row := to_jsonb(NEW); end if;
  _business_id := nullif(_row ->> 'business_id','')::uuid;
  _record_id := coalesce(_row ->> 'id','');
  if _business_id is null or _record_id = '' then if TG_OP = 'DELETE' then return OLD; else return NEW; end if; end if;
  insert into public.business_sync_changes (business_id, table_name, record_id, operation, record_data, changed_by)
  values (_business_id, TG_TABLE_NAME, _record_id, TG_OP, _row, auth.uid());
  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end; $function$;
grant select on public.business_sync_changes to authenticated;