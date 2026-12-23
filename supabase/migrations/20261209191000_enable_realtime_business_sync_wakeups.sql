-- Realtime is only a wake-up signal. The client always reads changes through the permission-scoped cursor RPC.
alter publication supabase_realtime add table public.business_sync_changes;
