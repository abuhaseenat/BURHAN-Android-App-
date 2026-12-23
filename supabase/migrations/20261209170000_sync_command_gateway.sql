-- Versioned command gateway for BURHAN sync v2.
-- This is additive: legacy RPCs/tables remain available during client migration.
create table if not exists public.business_sync_command_receipts (
  business_id uuid not null references public.businesses(id) on delete cascade,
  command_id uuid not null,
  command_type text not null,
  payload_hash text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  constraint business_sync_command_receipts_pkey primary key (business_id, command_id),
  constraint business_sync_command_receipts_type_check
    check (command_type in ('record_write','sale_commit','product_write'))
);

create index if not exists business_sync_command_receipts_created_at_idx
  on public.business_sync_command_receipts (business_id, created_at desc);

alter table public.business_sync_command_receipts enable row level security;
revoke all on public.business_sync_command_receipts from public, anon, authenticated;

create or replace function public.burhan_sync_execute_command(
  p_business_id uuid,
  p_command_id uuid,
  p_command_type text,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_hash text;
  v_receipt public.business_sync_command_receipts%rowtype;
  v_result jsonb;
  v_operation text;
  v_table text;
  v_record_id text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_business_id is null or p_command_id is null then
    raise exception 'Business and command identifiers are required';
  end if;
  if not exists (
    select 1 from public.business_members bm
    where bm.business_id = p_business_id
      and bm.user_id = auth.uid()
      and bm.is_active = true
  ) then
    raise exception 'Active business membership required';
  end if;
  if jsonb_typeof(coalesce(p_payload, 'null'::jsonb)) <> 'object' then
    raise exception 'Command payload must be an object';
  end if;
  if p_command_type not in ('record_write','sale_commit','product_write') then
    raise exception 'Unsupported sync command type';
  end if;

  v_hash := md5(p_payload::text);
  perform pg_advisory_xact_lock(
    hashtextextended(p_business_id::text || ':sync-command:' || p_command_id::text, 0)
  );

  select * into v_receipt
  from public.business_sync_command_receipts r
  where r.business_id = p_business_id and r.command_id = p_command_id
  for update;

  if found then
    if v_receipt.command_type <> p_command_type or v_receipt.payload_hash <> v_hash then
      raise exception 'A sync command identifier was reused with a different payload';
    end if;
    return v_receipt.result || jsonb_build_object('replayed', true);
  end if;

  if p_command_type = 'sale_commit' then
    v_result := public.burhan_sync_commit_sale_guard(
      p_business_id,
      p_payload->'sale',
      coalesce(p_payload->'items','[]'::jsonb),
      coalesce(p_payload->'payments','[]'::jsonb),
      coalesce(nullif(p_payload->>'after_change_id','')::bigint,0),
      coalesce(p_payload->>'operation','INSERT')
    );
  elsif p_command_type = 'product_write' then
    v_result := public.burhan_sync_write_product(
      p_business_id,
      p_payload->>'record_id',
      p_payload->>'operation',
      coalesce(nullif(p_payload->>'after_change_id','')::bigint,0),
      p_payload->'base_record',
      p_payload->'record',
      array[p_command_id::text],
      nullif(p_payload->>'device_id',''),
      nullif(p_payload->>'change_kind','')
    );
  else
    v_table := p_payload->>'table_name';
    v_record_id := p_payload->>'record_id';
    v_operation := p_payload->>'operation';
    if v_table is null or v_record_id is null or v_operation is null then
      raise exception 'Record write command is missing table, record ID, or operation';
    end if;
    v_result := public.burhan_sync_write_record(
      p_business_id,
      v_table,
      v_record_id,
      v_operation,
      coalesce(nullif(p_payload->>'after_change_id','')::bigint,0),
      coalesce(p_payload->'record','{}'::jsonb),
      coalesce(p_payload->'children','[]'::jsonb)
    );
  end if;

  insert into public.business_sync_command_receipts
    (business_id, command_id, command_type, payload_hash, result)
  values
    (p_business_id, p_command_id, p_command_type, v_hash, coalesce(v_result,'{}'::jsonb));

  return coalesce(v_result,'{}'::jsonb) || jsonb_build_object('replayed', false);
end;
$function$;

revoke all on function public.burhan_sync_execute_command(uuid,uuid,text,jsonb) from public, anon;
grant execute on function public.burhan_sync_execute_command(uuid,uuid,text,jsonb) to authenticated;
