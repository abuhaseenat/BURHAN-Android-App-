# Continue from here (new session, any account)

The owner should not have to explain anything. Read `CLAUDE.md`, then this file.
Work on branch `claude/sharp-noether-0w2et9` only. `main` is old.
Read `docs/REDESIGN_PLAN.md` only for the part you are working on.

## Owner's standing rules
- Read these notes at the start of each chat.
- Owner builds on a phone: simple English, one step at a time.
- Check the existing code before changing it; don't break what works.
- After each job, ask before building the APK, and update these notes (done, left, problems).
- Small fixes can be saved and wait; the owner does not want to update the app for one small fix.

## Latest (29 Dec 2026, Claude chat)
- Saved, not yet in an APK (2 Jan): credit "Remind" on WhatsApp with days, expected closing on the POS day form,
  out-of-stock no longer in the bell or the 12:30 reminder. Asked: hide long-finished items after 90 days (not delete)?
- Saved, **not yet in an APK** (1 Jan 2027): kept money can be spent (reminder stays), Reports has a Year view,
  Home cards include the kept money. Owner does not want a separate monthly report card.
- Saved, **not yet in an APK**: faster saves (photos no longer copied), hidden old stock list skipped, stock cards in
  batches of 24, big balance = own money + money kept for others. Owner's videos showed ~40 s stall after adding a
  product from a market trip: not reproduced, needs checking on the phone after the next APK.
- **APK 444 given to the owner (31 Dec)**: has every "not yet in an APK" item below. Waiting for phone check.
  Also waiting: owner's correction of the 29 and 30 Dec POS records.
- Saved, **not yet in an APK**: Move money redesigned (pick the date; tap any move to edit or delete, borrow included).
- Saved, not yet in an APK: market-trip "Add to a product I have" can add a new colour/size.
- Saved, not yet in an APK: POS/Charging form loads the chosen date's record when the date changes.
- Open: owner's 29 and 30 Dec POS records still need correcting (29: open 86,683, close 72,220; then fix 30's opening).
- **Owner confirmed APK 441:** everything works, sync fine, much faster (stock list too), borrow recorded and showing.
  Not asked yet: which day the borrowed POS money left POS (if earlier than the day recorded, that day's gain is off).
- **APK 441 given to the owner** (has every "not yet in an APK" item below). Waiting for the owner to check it on the phone.
- Borrowed or paid-back POS money changes that day's opening float.
- **Sync fixed in the cloud** (website-order sale merge, migration 20261229090000). Owner confirmed all 26 changes uploaded.
- Saved, **not yet in an APK**: "All money in it now" on Product page; same Product tab after unlock; lock after 20 minutes (was 1).
- Saved, not yet in an APK: a refused record no longer holds back unrelated uploads (tested with a mocked cloud).
- Saved, not yet in an APK: POS/Charging money cards no longer squeezed. Owner asked about borrowing between
  businesses (e.g. POS to Product, pay back later): offered, waiting for yes.
- Saved, not yet in an APK: borrow between businesses in Move money ("Borrowed, pay back later", owes line, pay back).
  Owner has ₦11,500 POS money used to restock Product, **not recorded yet**: record it after the new APK. Ask which
  day the money left POS (Move money writes into today's POS record).
- Saved, not yet in an APK: saving is faster (hidden old activity list no longer rebuilt).
- Ask before building the APK. Still to check on the phone: slow return to Sort after adding a product (cause not found); short freeze after sale/edit (measure first).

## Where we are (29 Dec 2026)
- **APK 440** was built and given to the owner. **Not yet confirmed installed.**
  First check: Product page, "Total with money lent and credit" (about 213,723 from the owner's last photo).
- In 440: kept-for-others money is taken off the total once (was twice); "New person" inside the loan and
  money-kept forms; a person's page hides "Record repayment" when they owe nothing and has "Give money back".
  The money lent button the owner meant was assumed from the code: confirm it is solved.
- The owner confirmed that selling price change at checkout and the online order discount work (APK 439).

## Waiting on
- **Staff password email (Imam).** `staff-invite-accept` now redirects to the Cloudflare Worker `burhan-staff`,
  and the owner added the allowed addresses in Supabase. Not yet confirmed that a new link works.
  Supabase's free email allows only a few per hour. Offer later: own SMTP, or a "Send link by WhatsApp"
  button (owner said no for now).
- Staff tested only with pretend accounts and a rolled-back cloud test, not on a staff phone.

## Decided: leave for now
- "POS/charging entry only" staff can still see old entries (cloud: write means read; no monthly total shown).
- Staff can still give item and sale discounts; with view sales they see sales amounts.

## Left to do
1. Owner to confirm: new picture on Rubber Shoes 122 reached the Hub; then redo others. Delete the
   Two-Tone Ladies Handbag again.
2. Owner checks: phone book button, eye buttons on the Money screen, real app lock while in Stock.
3. `hideamt-test` is flaky. Add `homeshare-test` to `run-all.sh`; update plan and `CLAUDE.md`.
4. `lendfix-test` fails between midnight and 1 AM Nigeria time.

## Warnings
- The live Hub was uploaded by hand on 19 Dec and may differ from `hub-site/`. A push to `hub-site/**`
  may publish over it. Compare first and ask the owner.
- Supabase change approvals in chat expire after about 90 seconds: tell the owner before sending one.

## Working from Claude chat (no Claude Code subscription)
- The repo can be cloned (public) to test; saving is through the GitHub connector. It cannot save workflow
  files or start workflows. If saving fails with 403, the owner must install "Claude Github MCP Connector".
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  commits tracked files and removes the script (wait about a minute). Save new files directly.
- `run-all.sh` takes more than 5 minutes: run the tests in parts. Tests need `www/android-shell.bundle.js`
  built first (esbuild with the stubs in `tools/design-tests/sim`). Do not commit it.
- APK: owner opens Actions > build-android.yml > Run workflow and **picks this branch**, not main.
  Download `apk-build-N` from Releases, check the changes are inside it, and give it to the owner
  as `BURHAN_Business_Store_N.apk`.

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted, the cloud database, or a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
