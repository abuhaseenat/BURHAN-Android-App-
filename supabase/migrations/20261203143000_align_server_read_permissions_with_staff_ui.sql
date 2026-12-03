-- Keep server-side RLS permission semantics aligned with the staff UI.
-- The UI explicitly treats write/update permissions as implying read access.
create or replace function private.has_business_permission(
  _business_id uuid,
  _permission text
) returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.business_members
    where business_id = _business_id
      and user_id = auth.uid()
      and is_active = true
      and (
        role = 'owner'
        or permissions ->> _permission = 'true'
        or case _permission
          when 'products.read' then permissions ->> 'products.write' = 'true'
          when 'categories.read' then permissions ->> 'categories.write' = 'true'
          when 'sales.read' then permissions ->> 'sales.update' = 'true'
          when 'debts.read' then permissions ->> 'debts.write' = 'true'
          when 'expenses.read' then permissions ->> 'expenses.write' = 'true'
          when 'pos.read' then permissions ->> 'pos.write' = 'true'
          when 'charging.read' then permissions ->> 'charging.write' = 'true'
          when 'history.read' then permissions ->> 'history.write' = 'true'
          when 'orders.read' then
            permissions ->> 'orders.update' = 'true'
            or permissions ->> 'orders.payment.update' = 'true'
          else false
        end
      )
  );
$function$;
