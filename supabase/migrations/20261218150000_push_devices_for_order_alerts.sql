-- Phones that get order alerts (Firebase Cloud Messaging). Applied to the testing project 2026-12-18.
create table if not exists public.push_devices (
  token text primary key check (length(token) between 20 and 4096),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null default 'android' check (platform in ('android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_devices_business_idx on public.push_devices(business_id);
alter table public.push_devices enable row level security;
-- No table policies: phones use the two functions below, the cloud uses the service role.
revoke all on public.push_devices from anon, authenticated;

create or replace function public.register_push_device(p_business_id uuid, p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_token is null or length(p_token) not between 20 and 4096 then raise exception 'Invalid device token.'; end if;
  if not exists (select 1 from business_members m where m.business_id = p_business_id and m.user_id = auth.uid() and coalesce(m.is_active, true)) then
    raise exception 'Not a member of this business.';
  end if;
  insert into push_devices(token, business_id, user_id) values (p_token, p_business_id, auth.uid())
  on conflict (token) do update set business_id = excluded.business_id, user_id = excluded.user_id, updated_at = now();
  -- one user keeps at most 5 phones
  delete from push_devices where user_id = auth.uid() and token in (
    select token from push_devices where user_id = auth.uid() order by updated_at desc offset 5);
  return true;
end $$;

create or replace function public.unregister_push_device(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  delete from push_devices where token = p_token and user_id = auth.uid();
  return true;
end $$;

revoke all on function public.register_push_device(uuid, text) from public, anon;
revoke all on function public.unregister_push_device(text) from public, anon;
grant execute on function public.register_push_device(uuid, text) to authenticated;
grant execute on function public.unregister_push_device(text) to authenticated;
