-- 1) The identity error now names the table and ids.
-- 2) A DELETE is identified by its id alone: older apps sent the local copy without business_id,
--    so every delete failed and blocked the whole sync queue.
do $$
declare d text; old_txt text; new_txt text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname='burhan_sync_write_record' and p.pronargs=7 and p.pronamespace='public'::regnamespace;
  d := replace(d, $q$raise exception 'Record identity does not match the active business';$q$,
    $q$raise exception 'Record identity does not match the active business (table %, id %, record id %, record business %)', v_table, p_record_id, coalesce(p_record->>'id','missing'), coalesce(p_record->>'business_id','missing');$q$);
  old_txt := $q$  if p_record->>'business_id' is distinct from p_business_id::text$q$;
  new_txt := $q$  -- A delete is identified by the record id alone (older app versions sent the local copy
  -- without business_id, which blocked the whole sync queue).
  if p_operation='DELETE' then
    p_record := jsonb_build_object('id',p_record_id,'business_id',p_business_id::text);
  end if;
  if p_record->>'business_id' is distinct from p_business_id::text$q$;
  if position('p_record := jsonb_build_object' in d)=0 then d := replace(d, old_txt, new_txt); end if;
  execute d;
end $$;
