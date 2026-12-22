-- Credit sales with a part payment failed: the app gives each debt payment a short id (uid()),
-- but debt_payments.id is a uuid. Turn a non-uuid id into a fixed uuid made from it (same input, same uuid).
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.burhan_sync_write_record(uuid,text,text,text,bigint,jsonb,jsonb)'::regprocedure);
  IF position('v_child_id := (v_child->>''id'')::uuid;' in d) = 0 THEN RAISE EXCEPTION 'debt payment line not found'; END IF;
  d := replace(d, 'v_child_id := (v_child->>''id'')::uuid;',
    'v_child_id := case when (v_child->>''id'') ~* ''^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' then (v_child->>''id'')::uuid else md5(p_business_id::text||'':debt-payment:''||p_record_id||'':''||(v_child->>''id''))::uuid end;');
  EXECUTE d;
END $$;
