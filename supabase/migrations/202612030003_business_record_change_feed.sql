create table if not exists public.business_sync_changes (
  change_id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  table_name text not null,
  record_id text not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  record_data jsonb,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index if not exists business_sync_changes_business_cursor on public.business_sync_changes (business_id, change_id);
create index if not exists business_sync_changes_record on public.business_sync_changes (business_id, table_name, record_id, change_id);
alter table public.business_sync_changes enable row level security;
create or replace function private.can_read_business_sync_change(_business_id uuid, _table_name text, _record_data jsonb)
returns boolean language plpgsql stable security definer set search_path to '' as $function$
declare _creator uuid; _sale_id text;
begin
  if private.is_business_owner(_business_id) then return true; end if;
  if _table_name = 'products' then return private.has_business_permission(_business_id, 'products.read');
  elsif _table_name = 'categories' then return private.has_business_permission(_business_id, 'categories.read');
  elsif _table_name = 'sales' then
    if not private.has_business_permission(_business_id, 'sales.read') then return false; end if;
    begin _creator := nullif(_record_data ->> 'created_by','')::uuid; exception when others then _creator := null; end;
    return _creator = auth.uid();
  elsif _table_name in ('sale_items','sale_payments') then
    if not private.has_business_permission(_business_id, 'sales.read') then return false; end if;
    _sale_id := _record_data ->> 'sale_id';
    return exists (select 1 from public.sales s where s.business_id = _business_id and s.id = _sale_id and s.created_by = auth.uid());
  elsif _table_name in ('debts','debt_payments') then return private.has_business_permission(_business_id, 'debts.read');
  elsif _table_name = 'expenses' then return private.has_business_permission(_business_id, 'expenses.read');
  elsif _table_name = 'pos_records' then return private.has_business_permission(_business_id, 'pos.read');
  elsif _table_name = 'charging_records' then return private.has_business_permission(_business_id, 'charging.read');
  elsif _table_name = 'activity_history' then
    if not private.has_business_permission(_business_id, 'history.read') then return false; end if;
    begin _creator := nullif(_record_data ->> 'actor_user_id','')::uuid; exception when others then _creator := null; end;
    return _creator = auth.uid();
  end if;
  return false;
end; $function$;
create policy "Members read permitted sync changes" on public.business_sync_changes for select
using (private.can_read_business_sync_change(business_id, table_name, coalesce(record_data,'{}'::jsonb)));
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
do $block$ declare _table text; begin
  foreach _table in array array['products','categories','sales','sale_items','sale_payments','debts','debt_payments','expenses','pos_records','charging_records','activity_history'] loop
    execute format('drop trigger if exists business_sync_change_capture on public.%I', _table);
    execute format('create trigger business_sync_change_capture after insert or update or delete on public.%I for each row execute function private.capture_business_sync_change()', _table);
  end loop;
end; $block$;