-- Server-only programs (order status on the Hub, order alerts) use the service role.
grant select on public.online_orders, public.online_order_items to service_role;
grant select, insert, update, delete on public.push_devices to service_role;
