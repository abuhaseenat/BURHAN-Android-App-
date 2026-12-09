# BURHAN Sync Redesign — Engineering Plan

## Goal
A hands-off, resilient sync experience: users work locally; permitted changes upload automatically; every signed-in device receives accepted cloud changes automatically; Style Hub reads the same authoritative cloud catalogue. No routine conflict-resolution prompts.

## Current environment discovered
- Git branch for redesign: `sync-redesign-safe-work`, created from `staff-sync-phase`.
- Supabase project `BURHAN testing` (`sfpaxlsarbnemzpzwylt`) is ACTIVE_HEALTHY.
- Supabase project `BURHAN business store.` (`pfczgroysskauzdttusw`) is INACTIVE. Do not target it for development or migrations.
- Testing DB currently contains test records (e.g. 29 products, 55 sales, 859 sync-feed rows); no data has been deleted or altered.
- Existing schema includes `business_sync_changes`, `business_sync_applied_operations`, bootstrap/pull RPCs, atomic sale RPCs and a specialised product merge RPC.
- Current client still exposes a Review/Sync Now and conflict panel. It stores a local operation journal in localStorage.
- The existing processor is ~68 KB and the alternate experimental branch is diverged significantly (36 commits ahead / 101 behind); do not merge it wholesale.

## Confirmed design problems / risks
1. The existing client and server protocol is split across bootstrap, change-feed pull, per-record writes, special product merge, special sale commits and manual conflict UI. This creates multiple reconciliation paths.
2. Client queues whole-record changes while product stock needs semantic operations (sale/restock/adjustment). Treating every product update alike is unsafe.
3. The product photo pipeline has two different stores: IndexedDB for local photo bytes and cloud product metadata/photo references. The sync payload strips inline data URLs. The cloud image upload/download lifecycle must be audited end-to-end; local photo hydration alone is not cloud photo sync.
4. The client bootstrap/rebase and permission-aware filtering must remain compatible with owner/staff RLS and must not leak owner-only financial data.
5. The experimental branch is not a safe base due to substantial divergence.

## Target architecture
- **Local-first UI:** business actions commit locally without waiting for network.
- **Durable outbox:** persist semantic commands (not only before/after whole-record snapshots), with stable UUID operation IDs and retry state.
- **Single cloud command boundary:** idempotent, permission-checked PostgreSQL RPCs apply business commands transactionally.
- **Server authority:** server commits accepted changes and appends one ordered change event in the same transaction.
- **Automatic pull:** cursor-based pull plus realtime wake-up; realtime is a notification, not the source of truth. Resume/online/periodic retry catches missed events.
- **Conflict policy:** merge non-overlapping metadata automatically; stock is applied as atomic deltas with non-negative stock guard; true business-rule collisions are safely rejected and shown as a simple actionable error, never an endless conflict queue.
- **Images:** upload bytes to Supabase Storage first, persist stable object paths and photo metadata in the product record, download missing/changed images to IndexedDB using per-photo revision/hash. Never clear local photos because a cloud reference is temporarily unavailable.
- **Hub:** reads published catalogue and available stock from the same server-authoritative product records; no local app state dependency.
- **Permissions:** all writes and reads remain enforced server-side per active membership and explicit staff permissions.

## Migration strategy
1. Build and test on the isolated `BURHAN testing` project only.
2. Keep current schema and data intact while proving the new protocol.
3. Use a versioned protocol marker and compatibility adapter during transition.
4. Once tests pass, perform a deliberate test-data reset/reseed if simplifying the schema requires it. Do not reset the inactive production project.
5. Only after owner + staff + Hub tests pass, prepare a reviewed production migration and deploy separately.

## Acceptance tests
- Fresh install bootstrap onto a populated business, with complete products, prices, variants, photos and permitted records.
- Owner creates/edits/restocks/deletes a product; another device and Hub reflect it automatically.
- Sale on device A reduces stock on all devices and Hub exactly once.
- Concurrent sales on two devices never oversell and never double-deduct on retry.
- Offline sale/restock/edit queues locally and converges after reconnect.
- Retry after timeout does not duplicate sales, payments, debts or stock movements.
- Staff permissions remain scoped; owner-only finance never appears on staff devices.
- Photo add/replace/remove and multi-photo gallery survive reload, reinstall/restore and cross-device sync.
- Backup/restore continues to work independently of the sync journal.
- No routine manual conflict controls or unresolved stale conflict queue.

## Current status
Audit and design only. No application code, database schema, storage objects or records have been changed by this redesign branch yet.
