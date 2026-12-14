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
- Offline checkout is blocked before a stock-tracked sale is recorded; checkout requires a live cloud stock check, followed by the atomic server-side stock guard. Offline non-sale work may still be queued where the feature permits it.
- Retry after timeout does not duplicate sales, payments, debts or stock movements.
- Staff permissions remain scoped; owner-only finance never appears on staff devices.
- Photo add/replace/remove and multi-photo gallery survive reload, reinstall/restore and cross-device sync.
- Backup/restore continues to work independently of the sync journal.
- No routine manual conflict controls or unresolved stale conflict queue.

## Detailed audit findings (9 December 2026)

### Client outbox and wake-up
- The outbox is stored in localStorage under `burhan_business_build1_outbox_v1`, with a hard cap of 1,200 operations. When the cap is reached, new changes are deliberately not enqueued; the code marks `needsRebase` and preserves the existing queue. This avoids deleting queued operations, but later local changes can remain only on that device until a separate rebase/bootstrap succeeds.
- The journal is populated by wrapping the global `save()` function and diffing complete serialized business snapshots. This is fragile around multiple save wrappers, remote-apply suppression, and actions that update data outside the normal save path.
- Automatic sync now wakes after a captured local change, browser `online`, auth change, Realtime INSERT notifications on the permission-scoped change feed, app focus/foreground resume, and a 30-second foreground polling fallback. Realtime is only a wake-up; the client still fetches data through the cursor-based permission-scoped pull RPC.
- The processor injects a manual Review & Sync Records button and per-record Keep-this-device / Use-cloud-version actions. This contradicts the requested hands-off experience.

### Server protocol
- Pull uses a permission-scoped change feed and a cursor. Bootstrap returns a snapshot and high-watermark.
- Product writes use a dedicated merge RPC with operation-ID idempotency checks and per-product advisory locking. Stock delta and absolute-quantity paths are distinct, which is necessary to avoid double deductions and preserve manual quantity edits.
- Sales use a separate guarded transactional RPC. It checks parent and child change-feed rows after the client cursor; a concurrent child edit can reject the whole sale sync even when the business operation could be reconciled.
- Other records use a generic optimistic write RPC. It checks whether the record changed after the client's cursor and can return a conflict instead of applying a safe merge. Thus the current system has different concurrency rules by record type.
- The feed includes separate events for parent and child entities (e.g. sales, sale items, sale payments). The client must coordinate them, increasing the ways a parent can be blocked by child events.
- The testing database has 2 rows in the applied-operation ledger at audit time. No rows were modified by this audit.

### Photo lifecycle
- Local product photo bytes are kept in IndexedDB, while compact business data is saved in localStorage.
- Sync payload normalization intentionally strips photo bytes; cloud references are stored separately in product fields.
- The current download path skips cloud photo hydration whenever it finds any existing local data URL. It does not compare per-photo revisions/hashes before deciding to skip. This can leave a device with a stale or incomplete gallery after a cloud photo change.
- When any requested cloud photo fails to download, the current non-forced hydration path leaves the local gallery unchanged. This avoids accidental deletion but does not provide a durable retry record or guarantee eventual completion.
- The photo storage bucket in the testing project is private and named `burhan-business-testing`; the separate private backup bucket is `burhan-business-backups`.

### Security and data boundaries
- The testing project has active membership and per-table RLS policies. The sync change feed has a permission-scoped SELECT policy; privileged sync RPCs independently check active membership and permissions.
- The inactive `BURHAN business store.` project remains out of scope. All development work must continue against `BURHAN testing` only.
- Existing test records and storage objects remain intact. No destructive SQL, schema changes, or storage writes have been performed by this audit.


- Generic record edits now carry a base snapshot for safe reconciliation. Expenses, POS records and charging records use a server-side field-level merge: the local device's changed fields win overlapping edits, while unrelated cloud-side changes are preserved. Nested `legacy_data` is merged by key as well. The wrapper takes the same per-record advisory lock and row lock before merging, then invokes the existing permission-checked write path. Debts are deliberately excluded because payment child rows still need a proper three-way merge; sales remain on their guarded transactional workflow.
- The batch gateway now passes `base_record` into the generic write wrapper. The app journal captures before-snapshots for records, and the processor maps them into the cloud row shape before upload.
- SQL transaction tests passed for overlapping and non-overlapping expense edits, including nested legacy metadata; POS opening/closing reconciliation; charging notes/income reconciliation; and a full batch-gateway generic update. The atomic batch rollback test was rerun after this gateway change: a successful first command was rolled back when the second command failed. Every test transaction was rolled back.
- Product lifecycle tests passed inside rollback-only transactions: an owner product DELETE removed the temporary cloud row and wrote a product DELETE change-feed event; a product update preserved `legacy_data.isFeatured=true` and `online_visible=true`, matching the public catalogue Edge Function's `is_featured` mapping. No temporary product, expense, POS or charging rows remain.
- The two generic merge migrations are recorded on the testing project as `sync_generic_metadata_auto_merge` and `grant_sync_generic_merge_gateway`, with matching migration files committed to the isolated GitHub branch. Authenticated users can execute the wrapper; anonymous users cannot. The internal JSON merge helper is not executable by client roles.

- The testing project's `business_sync_changes` table is now in the `supabase_realtime` publication. RLS remains enabled and the existing SELECT policy calls `private.can_read_business_sync_change`; Realtime payloads are never applied directly by the client. The subscription only schedules the same cursor pull, with the 30-second foreground poll as a fallback.

## Product lifecycle and Hub controls (9 December 2026)
- Restored two separate owner controls in the app: `onlineVisible` (Publish to Hub) and `isFeatured` (Featured on Hub). Both are available in the product editor and as compact checkboxes on regular in-stock product cards.
- The featured property deliberately uses the exact `legacy_data.isFeatured` contract consumed by the existing `public-store-catalogue` Edge Function. The product sync mapper preserves it inside `legacy_data`; it is not a new, unverified database column. The catalogue exposes it as `is_featured`.
- Added owner-only permanent product deletion from the item details view. The local product record is removed through the normal save/journal path; the existing product sync command supports owner-only DELETE with a base snapshot and appends a cloud change event. The Hub catalogue query reads only rows where `online_visible=true`, so a successfully synchronized product deletion removes it from the published catalogue too.
- Deletion leaves historical sales and financial records intact; sale records are not deleted or rewritten. Staff cannot delete products even if a UI handler is invoked directly.
- Local IndexedDB photo keys are cleaned after the local deletion is safely saved. Cloud Storage object garbage collection is not yet implemented; orphaned image objects may remain until the dedicated photo lifecycle cleanup is added. Do not claim storage cleanup is complete.
- Static validation: all 48 inline scripts in the app HTML parse successfully. The app editor/card controls and deletion entry point are present. Full end-to-end cloud deletion and Hub refresh still require the integrated sync worker and scenario tests; this branch is not ready for installation.

## Redesign implementation sequence
1. Add an isolated, versioned command/idempotency protocol on the testing project without dropping or renaming current tables.
2. Add durable operation receipts and append-only server events in the same transaction as each command. Define explicit command types for product metadata, stock delta/restock/absolute adjustment, sale commit/cancel, and photo manifest changes.
3. Replace snapshot-diff queueing with a durable local command outbox. Keep a compatibility reader for the current outbox so pending work is migrated, not discarded.
4. Add a single worker with a lock, bounded batches, retry/backoff, foreground/online/auth/realtime wake-ups, and cursor advancement only after local application succeeds.
5. Add a revision/hash-based photo manifest and retryable transfer worker. Cloud photo paths are stable and immutable per revision; a failed download never clears the last good local photo.
6. Remove manual conflict-resolution UI only after the new worker has passed the acceptance suite. Do not remove old RPCs/tables until no supported client depends on them.
7. Run automated SQL/JS tests and scenario tests on a disposable test business before asking the user to test on a second phone.

## Current status
- Completed the first client/server audit and documented the concrete failure points above.
- Added an RLS-protected command receipt ledger and an authenticated ordered batch RPC through additive migrations on the ACTIVE `BURHAN testing` project only. The batch gateway routes product, sale and generic record commands through the existing transactional write functions.
- The batch gateway uses one stable receipt per local operation ID, replays already-committed operations, preserves a per-record accepted cursor across partial retries, and makes the whole submitted batch roll back if any command returns a business conflict. This prevents a product stock update from committing when its paired sale command in the same batch is rejected.
- Transaction-scoped SQL tests passed for sequential updates to the same record, replaying a committed operation followed by a new operation, and all-or-nothing rollback when a later command conflicts. Every test transaction was rolled back; follow-up queries confirmed zero test records and zero test receipts persisted.
- Verified RLS is enabled on the receipt ledger, authenticated users can execute the batch RPC, anonymous users cannot, and the receipt ledger is private. The superseded single-command RPC was removed; only the batch boundary remains.
- The app-side processor now prepares every journal event as an individually idempotent command and sends commands from the same local save in one atomic server batch. Product stock transitions are deliberately not coalesced: each retains its own operation ID and base/desired quantity snapshot, preventing a retry plus a newer offline sale/restock from replaying an already-applied stock delta.
- The client carries server-accepted per-record cursors from one local-save batch into the next. The server excludes that transport cursor from the idempotency payload hash, so a retry can safely use the newly accepted cursor without changing the operation's identity.
- The client verifies every returned operation ID before acknowledging anything locally. A server error leaves the affected save queued; later local save versions wait until the earlier batch succeeds.
- Product photo hydration now avoids replacing a product with pending local photo edits, compares the complete cloud gallery against the local gallery signature, and only persists a downloaded gallery after every referenced image is available. A missing cloud reference no longer clears local photos during ordinary hydration.
- The client code parses successfully after these changes. The database transaction tests passed for product insert + replay + a later stock delta (final quantity checked inside the transaction), and for cursor-adjusted retries across batches. All test transactions were rolled back; no test rows or receipts remain.
- Product metadata reconciliation now applies local-last-write-wins to descriptive fields and variation metadata while preserving unrelated cloud-side field edits. Stock remains semantic: ordinary sale/restock deltas merge against current server quantity; insufficient stock and concurrent absolute quantity edits remain guarded rather than silently overwriting inventory.
- The client also holds product stock commands linked to a sale whenever that sale has an unresolved server conflict. A sale and its stock changes are committed together for the same local save; a sale conflict cannot leave the product stock change free to upload on the next retry.
- A database transaction test simulated two devices changing different and overlapping product metadata fields. The resulting row retained the local edit for the overlapping field and the remote edit for an untouched field; variation metadata followed the same rule. The test transaction was rolled back.
- A separate stock-guard test confirmed that two concurrent sales cannot reduce server stock below zero; the later sale is rejected by the transactional product write. The test transaction was rolled back.
- The client integration is still on the isolated redesign branch and is not deployed or connected to the live Hub. The legacy manual conflict panel remains temporarily while automatic rebase/merge behaviour is completed. No existing business rows or storage objects were changed.
- The redesign branch now includes the refactored batch-based processor in the app entry point, plus the restored Hub publish/featured controls and owner-only product deletion. These are development-branch changes only; the branch is not deployed and full sync scenarios are not yet proven.

- Debt payments now receive stable client-generated IDs when recorded, including the initial deposit at sale creation. Retries and cross-device reconciliation no longer depend on array position or payment content.
- Incremental debt hydration now always reads the canonical `debt_payments` child table instead of trusting a potentially stale parent `legacy_data.payments` snapshot. It merges payment IDs and derives paid/balance totals from the reconciled ledger when child rows exist.
- Remote debt-payment child events now update the local payment ledger by ID and recalculate the debt and linked sale paid/balance totals from the resulting payment list. Processor syntax validation passed. Concurrent local debt edits still retain a guarded review path until operation-level rebase is completed; this is not yet full automatic debt conflict resolution.

- Sale transition audit confirmed the existing server path already provides stable command receipts, atomic batch rollback, sale-level advisory locking, sale/item/payment conflict checks, and a linked-product hold when a sale command conflicts. These safeguards were retained; no duplicate sale-sync implementation was added.
- The existing cancellation workflow already marks a sale cancelled and records the corresponding positive stock delta as a `sale_reversal`; the product write and sale update from one local save are submitted in the same atomic batch. The sale guard rejects stale competing sale changes, and the batch transaction prevents a stock restoration from committing alone.
- Fixed one local cancellation failure case: if local persistence fails or cancellation throws after mutating the in-memory records, the app now restores the sale, affected product/variant quantities, history list, and debt-list reference instead of leaving a half-cancelled state in memory.
- Behaviour checks passed against the actual extracted cancellation function: a simulated failed save restored the original sale and stock values; a successful cancellation restored product and variant quantity once; a second cancellation attempt did not restore stock again. All 52 inline app scripts and the sync processor parsed successfully after the change.
- Closed the cross-device duplicate stock-effect gap found during the sale audit. Product stock commands now carry the originating sale ID for a single-sale stock transition. The authenticated batch gateway records each `(business, sale, product, effect kind)` once in an RLS-protected ledger; a second device submitting the same sale/product deduction or reversal receives an idempotent acknowledgement instead of applying the stock delta again. The ledger write and stock update share the same database transaction, so a sale conflict rolls both back together.
- A rollback-only database test submitted two distinct command IDs for the same sale/product reversal key and confirmed the ledger retained exactly one effect. The test transaction was rolled back. The batch RPC retains its authenticated execute grant; the new ledger has RLS enabled and no client-role table grants.
- The sale guard now treats an older-cursor retry as already applied only when the sale parent matches the submitted sale and the current sale-item and sale-payment child contents also match. A genuine child-content difference remains a conflict. The client submits sale commands before their linked product stock commands so the server can validate the committed sale state before applying a stock effect.
- A full rollback-only server scenario passed: create a sale (stock 10→9), cancel it (9→10), then replay the same cancellation from a second device using stale pre-cancellation cursors and different command IDs. The retry was acknowledged, the final quantity remained 10, and the ledger contained exactly one sale effect and one reversal effect. The complete test transaction was rolled back.
- Remaining sale validation is end-to-end: run two-device cancellation races and verify the Hub reflects the final stock, and separately test payment/debt-linked sales (which the current UI deliberately blocks from cancellation until reconciled). No live business sale was created, cancelled, or modified during this audit.


- **10 December — concurrent absolute stock edit recovery:** added migration `20261210100000_merge_concurrent_absolute_stock_edits_as_deltas.sql` on the active testing project and committed it to `sync-redesign-safe-work`. When a manual quantity/variation edit races with another device's stock movement, the server now applies the local intended adjustment delta to the latest cloud quantity instead of creating a routine same-field conflict. If the target quantity is already present, it does not apply the adjustment twice. The non-negative stock guard remains in place; an adjustment that would make stock negative is rejected with an explicit `insufficient_stock_after_concurrent_sales` reason. Rollback-only tests passed through the actual atomic batch RPC: product quantity merge, variant quantity merge, stable command replay without duplicate stock movement, and rejection/rollback on insufficient stock. All test rows, receipts and stock changes were rolled back. No live business records or live Hub deployment were changed.
- **10 December — processor error fidelity:** the atomic batch handler now preserves the server's exact `conflict_reason` and cloud record instead of replacing every failure with a generic conflict label. The review panel distinguishes `insufficient_stock_after_concurrent_sales`, pauses the generic Keep-device/Use-cloud choices for that case, and explains that the atomic batch was rolled back. JavaScript syntax validation passed. This is an intermediate safeguard, not an end-to-end resolution: the safe owner workflow for a rejected local sale/stock change still needs to be designed so the sale cannot later upload without its matching stock effect. No phone test or Hub reflection test has been run.


Next: validate the online-first checkout on real owner/staff devices and two devices selling the same final product/variant. Then verify app-to-cloud-to-Hub quantity reflection and photo lifecycle before any live deployment. The checkout implementation is not considered production-proven until those tests pass. Debt-payment concurrency remains on its guarded owner-only path and is deliberately deprioritised. Keep legacy RPCs until the replacement is proven.


## Atomic stock rejection safeguard (10 December 2026)

- A targeted review found that an insufficient-stock response rolls back the full `burhan_sync_execute_batch` transaction, but the client previously marked only the matching product operation as conflicted. Related sale operations from that same local save could remain pending, creating a risk that a sale command might be retried without its paired product stock command.
- The processor now recognises `insufficient_stock_after_concurrent_sales` as an atomic-batch rejection. It marks every operation in that rolled-back local-save batch as held/conflicted and stores the full operation-ID set on the conflict record.
- Later local versions touching records from the rejected batch remain held. Later batches that do not touch those records are allowed to continue.
- The conflict panel explains that the sale and stock changes are held together and does not offer the generic Keep-this-device / Use-cloud actions for this business-rule rejection.
- Added `scripts/check-sync-atomic-rejection.mjs` and wired it into the sync/startup GitHub Actions workflow. The script checks processor syntax and guards the critical source invariants.
- The processor file passed a JavaScript syntax check before commit. The GitHub Actions run has not yet been observed, and no real-device or end-to-end test has been performed.
- This is a safety containment step, not the complete recovery workflow for a rejected local sale. The user-facing resolution for a genuinely insufficient-stock sale still needs a deliberate design and test; do not describe the sync redesign as complete.

- Follow-up: the atomic rejection regression test's source-range boundary was corrected, and GitHub Actions run `443` completed successfully on the updated processor and regression script, including the sale-reference check.


## Online-first atomic checkout (10 December 2026)
- Replaced the separate live product-stock read with an online-session gate and an authoritative server-side commit. A ready device does not issue a product-stock query for every checkout; it verifies the authenticated session and lets the final transaction validate current stock.
- If the device has not completed its initial sync, or has pending changes affecting a product in the cart, the app first runs the required sync and rechecks the cart against the refreshed local inventory. Relevant unresolved product/sale conflicts block checkout.
- After local save, checkout immediately submits only the local-save version containing that sale and its linked stock effects. The processor orders the sale command before the product stock commands and sends them together through the existing `burhan_sync_execute_batch` RPC.
- The database RPC executes the sale, sale items/payments and linked product stock updates in one PostgreSQL transaction. The product write verifies the source sale and applies the quantity delta to the latest cloud row, including stable variant IDs. If product or variant stock would go below zero, the whole batch rolls back.
- The app does not clear the cart or show the success receipt until the sync journal acknowledges the complete batch or the cloud sale ID confirms that the transaction committed. The checkout button shows a short “Confirming online sale…” state while this happens.
- Before the database RPC is called, the processor verifies that every tracked product in the sale has its matching sale-linked stock command and that every other operation created by the same checkout save (including debt, expense and activity-history writes) can join the same batch. If any linked operation is blocked, the sale is not sent.
- If a sale ID lookup confirms a transaction after a lost response, unacknowledged command IDs are left queued for idempotent retry; they are not discarded merely because the sale row exists.
- A known insufficient-stock rejection is returned to the checkout flow without creating a generic manual conflict. The app restores its pre-sale local snapshot, discards only the operation IDs created by that checkout, and keeps the cart for correction.
- The checkout-only sync mode skips pull phases during the commit/rollback window, isolates the sale's local-save version from unrelated queued work, and avoids a redundant product-photo read when the stock update does not change photos. Other queued work continues through normal automatic sync.
- If the server response and the follow-up sale lookup are both unavailable, the app does not report success or allow a second checkout in the same session; it preserves the uncertain transaction for later verification rather than risking a duplicate.
- Added regression checks for online session gating, no separate stock-read round trip, checkout batch scoping, rejection handling, rollback hooks and the processing indicator. GitHub Actions run `462` completed successfully for the branch's syntax/startup and checkout regression checks.
- No new database migration was required; this reuses the existing atomic sync batch and product-write functions. No live Hub deployment or real-device/two-device test has been performed yet. Do not describe this path as production-proven until those tests pass.
