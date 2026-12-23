create or replace function private.set_activity_actor_context()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  claims jsonb;
  member_role text;
begin
  new.actor_user_id := auth.uid();
  select bm.role into member_role
  from public.business_members bm
  where bm.business_id = new.business_id
    and bm.user_id = auth.uid()
  limit 1;

  claims := auth.jwt();
  new.actor_role := member_role;
  new.actor_name := coalesce(
    nullif(trim(claims -> 'user_metadata' ->> 'display_name'), ''),
    nullif(trim(claims -> 'user_metadata' ->> 'full_name'), ''),
    case when member_role = 'owner' then 'Owner'
         when member_role = 'staff' then 'Staff'
         else 'Unknown user' end
  );
  return new;
end;
$function$;

drop trigger if exists set_activity_actor_context on public.activity_history;
create trigger set_activity_actor_context
before insert on public.activity_history
for each row execute function private.set_activity_actor_context();
