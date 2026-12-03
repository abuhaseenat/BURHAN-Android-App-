-- Additive staff attribution. Existing records remain unassigned until their creator can be proven.
alter table public.sales
  add column if not exists created_by uuid references auth.users(id) on delete set null;
alter table public.sales
  alter column created_by set default auth.uid();

alter table public.activity_history
  add column if not exists actor_user_id uuid references auth.users(id) on delete set null,
  add column if not exists actor_name text,
  add column if not exists actor_role text;

-- Sales: owners retain full business access; staff can read/update only their own sales.
drop policy if exists "Create sales" on public.sales;
create policy "Create sales"
on public.sales for insert to authenticated
with check (
  created_by = (select auth.uid())
  and private.has_business_permission(business_id, 'sales.create')
);

drop policy if exists "Read sales" on public.sales;
create policy "Read sales"
on public.sales for select to authenticated
using (
  private.is_business_owner(business_id)
  or (
    created_by = (select auth.uid())
    and private.has_business_permission(business_id, 'sales.read')
  )
);

drop policy if exists "Update sales" on public.sales;
create policy "Update sales"
on public.sales for update to authenticated
using (
  private.is_business_owner(business_id)
  or (
    created_by = (select auth.uid())
    and private.has_business_permission(business_id, 'sales.update')
  )
)
with check (
  private.is_business_owner(business_id)
  or (
    created_by = (select auth.uid())
    and private.has_business_permission(business_id, 'sales.update')
  )
);

-- Child rows follow the visibility/ownership of their parent sale.
drop policy if exists "Read sale items" on public.sale_items;
create policy "Read sale items"
on public.sale_items for select to authenticated
using (
  exists (
    select 1 from public.sales s
    where s.id = sale_items.sale_id
      and s.business_id = sale_items.business_id
      and (
        private.is_business_owner(s.business_id)
        or (s.created_by = (select auth.uid())
            and private.has_business_permission(s.business_id, 'sales.read'))
      )
  )
);

drop policy if exists "Create sale items" on public.sale_items;
create policy "Create sale items"
on public.sale_items for insert to authenticated
with check (
  exists (
    select 1 from public.sales s
    where s.id = sale_items.sale_id
      and s.business_id = sale_items.business_id
      and s.created_by = (select auth.uid())
      and private.has_business_permission(s.business_id, 'sales.create')
  )
);

drop policy if exists "Update sale items" on public.sale_items;
create policy "Update sale items"
on public.sale_items for update to authenticated
using (
  exists (
    select 1 from public.sales s
    where s.id = sale_items.sale_id
      and s.business_id = sale_items.business_id
      and (
        private.is_business_owner(s.business_id)
        or (s.created_by = (select auth.uid())
            and private.has_business_permission(s.business_id, 'sales.update'))
      )
  )
)
with check (
  exists (
    select 1 from public.sales s
    where s.id = sale_items.sale_id
      and s.business_id = sale_items.business_id
      and (
        private.is_business_owner(s.business_id)
        or (s.created_by = (select auth.uid())
            and private.has_business_permission(s.business_id, 'sales.update'))
      )
  )
);

-- Payments follow parent-sale visibility and write permissions.
drop policy if exists "Read sale payments" on public.sale_payments;
create policy "Read sale payments"
on public.sale_payments for select to authenticated
using (
  exists (
    select 1 from public.sales s
    where s.id = sale_payments.sale_id
      and s.business_id = sale_payments.business_id
      and (
        private.is_business_owner(s.business_id)
        or (s.created_by = (select auth.uid())
            and private.has_business_permission(s.business_id, 'sales.read'))
      )
  )
);

drop policy if exists "Create sale payments" on public.sale_payments;
create policy "Create sale payments"
on public.sale_payments for insert to authenticated
with check (
  exists (
    select 1 from public.sales s
    where s.id = sale_payments.sale_id
      and s.business_id = sale_payments.business_id
      and s.created_by = (select auth.uid())
      and private.has_business_permission(s.business_id, 'sales.create')
  )
);

drop policy if exists "Update sale payments" on public.sale_payments;
create policy "Update sale payments"
on public.sale_payments for update to authenticated
using (
  exists (
    select 1 from public.sales s
    where s.id = sale_payments.sale_id
      and s.business_id = sale_payments.business_id
      and (
        private.is_business_owner(s.business_id)
        or (s.created_by = (select auth.uid())
            and private.has_business_permission(s.business_id, 'sales.update'))
      )
  )
)
with check (
  exists (
    select 1 from public.sales s
    where s.id = sale_payments.sale_id
      and s.business_id = sale_payments.business_id
      and (
        private.is_business_owner(s.business_id)
        or (s.created_by = (select auth.uid())
            and private.has_business_permission(s.business_id, 'sales.update'))
      )
  )
);

-- Activity history records must identify the authenticated actor on creation.
drop policy if exists "Create activity history" on public.activity_history;
create policy "Create activity history"
on public.activity_history for insert to authenticated
with check (
  actor_user_id = (select auth.uid())
  and private.has_business_permission(business_id, 'history.write')
);
