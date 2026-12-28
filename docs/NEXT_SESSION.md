# Continue from here (new session, any account)

The owner should not have to explain anything. Read `CLAUDE.md`, then this file.
Work on branch `claude/sharp-noether-0w2et9` only. `main` is old.
Read `docs/REDESIGN_PLAN.md` only for the part you are working on.

## Owner's standing rules
- Read these notes at the start of each chat.
- Owner builds on a phone: simple English, one step at a time.
- Check the existing code before changing it; don't break what works.
- After each job, ask before building the APK, and update these notes (done, left, problems).

## Where we are (25 Dec 2026)
- **APK 438** is installed. It has: brother's share line, phone book button, delete fix, picture upload
  fix, Stock place-keeping (first version) and a "By category" button.
- **In the code, not in an APK yet:** Stock holds your place after saving an edit (something else scrolls
  to the top about a second later) and opens Stock again after the lock even without a touch; "By category"
  replaced by a small **sub category** picker (what the owner meant). Tested in a headless browser with an
  imitated lock. **Next: ask the owner before building.**

## 26 Dec: in the code, not in an APK yet
- Owner can change the selling price per item at checkout (receipt shows only that price). Not for staff or online orders.
- Online order: extra whole-order discount box unlocked. The database change is applied (26 Dec) and
  tested with a rolled-back order. Item 1 below is done.

## Saved, waiting for the next APK (owner: do not build for this alone)
- Total business money took "kept for others" off twice (POS showed 46,158 instead of 146,158). Fixed in
  `www/burhan-worth.js`. APK 439 still has the old total. Remind the owner when the next APK is built.

- Money lent: "New person" inside the loan and money-kept forms; a person's page hides "Record repayment"
  when they owe nothing (it used to close the page) and offers "Give money back" for kept money.

## Also 26 Dec (done, live)
- Staff password link: Supabase `staff-invite-accept` redirects to the Cloudflare Worker `burhan-staff`.
- "POS/charging entry only" still lets staff see old entries (cloud: write means read). Owner: leave for now.

## Left to do
1. **Online order checkout: discount box closes the keyboard.** Cause found: it is `readonly` on purpose
   when `BURHAN_ACTIVE_WEBSITE_ORDER` is set (`www/burhan-sale.js` ~line 269; per-item box in `index.html`).
   The cloud function `complete_public_online_order_sale` takes discount and total from the order row, so
   unlocking the box alone would record wrong money. Needs a database function change: explain
   "Now / After" and get the owner's yes first.
2. Owner to confirm: new picture on Rubber Shoes 122 reached the Hub; then redo others (remove picture,
   Update, add, Update). Delete the Two-Tone Ladies Handbag again.
3. Owner checks: phone book button, eye buttons on the Money screen, real app lock while in Stock.
4. `hideamt-test` is flaky. Add `homeshare-test` to `run-all.sh`; update plan and `CLAUDE.md`.
5. `lendfix-test` fails between midnight and 1 AM Nigeria time.

## Working from Claude chat (no Claude Code subscription)
- The GitHub connector saves small files; it cannot save workflow files or start workflows.
  If saving fails with 403, the owner must install "Claude Github MCP Connector" on the repo.
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  commits and removes the script (wait about a minute). Then pull, run `scripts/check-*.mjs` and tests.
- Tests need `www/android-shell.bundle.js` built first (esbuild with the stubs in `tools/design-tests/sim`),
  or they report "file not found". Do not commit it.
- APK: owner opens Actions > build-android.yml > Run workflow and **picks this branch**, not main.
  Then download it from Releases here, check the changes are inside it, and give it to the owner
  as `BURHAN_Business_Store_N.apk` (build 436 was old code).
- The chat cannot open the Supabase web address, so the Hub cannot be viewed from it.

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
