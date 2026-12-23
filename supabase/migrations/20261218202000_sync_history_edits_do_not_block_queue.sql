-- History is a permanent record in the cloud. A phone that deletes or edits a history line keeps its
-- own copy; the cloud keeps the original and the sync queue moves on (it used to stop the whole queue).
do $$
declare d text; old_txt text; new_txt text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname='burhan_sync_write_record' and p.pronargs=7 and p.pronamespace='public'::regnamespace;
  old_txt := $q$  if v_table='activity_history' and p_operation<>'INSERT' then
    raise exception 'Activity history is append-only';
  end if;$q$;
  new_txt := $q$  if v_table='activity_history' and p_operation<>'INSERT' then
    -- History is a permanent record in the cloud. A phone that deletes or edits a history line
    -- keeps its own copy; the cloud keeps the original and the sync queue moves on.
    return jsonb_build_object('ok',true,'already_applied',true,'kept_cloud_history',true);
  end if;$q$;
  if position(old_txt in d)>0 then d := replace(d, old_txt, new_txt); execute d; end if;
end $$;
