# Continue from here (new session, any account)

Paste this into a new session:

> Continue BURHAN from my GitHub repo `abuhaseenat/BURHAN-Android-App-`, branch `claude/sharp-noether-0w2et9`.
> Read `docs/NEXT_SESSION.md` and `CLAUDE.md`. Then tell me what is open, in short, simple sentences.

## Where we stopped (24 Dec 2026)
- Latest app: **APK 433** (release `apk-build-433`). The owner has not yet confirmed it on the phone.
- 431: each eye shared between Home and its business page; a synced credit payment counted once; cleaner receipt.
- 432: cancelled sales owe nothing; wrong give-back line gone; payment lists show only money paid after the sale.
- 433: POS "Miscalculated" comes off the day it is settled (plan section 87).
- The 23 Dec POS closing is now in the cloud.

## Open work, in this order
1. **Check APK 433 with the owner.** POS 21 Dec should show 0 and 23 Dec about +₦2,355. The customer fixed on
   23 Dec should owe ₦4,000 only, with no Recent payments.
2. **Sync asked "need your choice" on the open POS day** (23 Dec night). It looked like the phone's own earlier
   upload coming back while a newer edit waited. Not yet investigated.
3. **Midnight to 1 AM:** `lendfix-test` fails in that hour (Nigeria time) and passes with `TZ=UTC`. A money move is
   stamped with the UTC date (still the day before) while the POS record uses the local date. Check whether lending
   from POS in that hour is counted on the phone.

## How we work (please keep doing this)
1. **Understand first.** Read the code and, when a number looks wrong, the real records in the cloud project
   (read only). Compare with the owner's screenshot. Find the cause before changing anything.
2. **Talk before changing how money is counted**, or changing, replacing or hiding a working function. Show a small
   "Now / After" table with their own numbers and wait for "yes". Clear bugs can be fixed straight away.
3. **Make a small, clean change** on the work branch. No piles of patches. If stored data is already wrong, add a
   repair that is safe to run twice and does not send anything wrong to the cloud.
4. **Write a test with the owner's real numbers** (made-up names and phone numbers: this repo is public).
5. **Run all checks:** `bash tools/design-tests/regression/run-all.sh` (about 20 minutes; every line should end `[]`).
   If the shell has no internet, the Back test line needs esbuild from a local install. "File not found" console
   lines only mean the shell bundle was not built. Never commit the bundle or APKs.
6. **Save:** update `docs/REDESIGN_PLAN.md`, this file and `CLAUDE.md`, commit, push.
7. **Build the APK** (`build-android.yml`, see `CLAUDE.md`), download it and give it to the owner as
   `BURHAN_Business_Store_N.apk`.
8. **Report in short, simple sentences:** what changed for them, what to check, and anything not done. Say honestly
   if the mistake was ours.

## New account checklist
- Connect GitHub (with push access to this repo) and, to check records, Supabase ("BURHAN testing" project).
- Never paste keys or passwords in chat.
