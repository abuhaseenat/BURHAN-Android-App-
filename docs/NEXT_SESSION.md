# Continue from here (new session, any account)

This file is complete on its own. The owner should not have to explain anything.

**The owner only needs to say:** "Continue BURHAN. Read CLAUDE.md in my GitHub repo abuhaseenat/BURHAN-Android-App-."

**You (new session): do this first**
1. Use branch `claude/sharp-noether-0w2et9`. `main` is old: never build from it or work on it.
2. Read `CLAUDE.md`, then this file. Read `docs/REDESIGN_PLAN.md` only for the part you are working on.
3. Greet the owner with what is open, in 3 or 4 short, simple sentences. Do not ask them to explain the past.

## Where we stopped (24 Dec 2026)
- Latest app: **APK 433** (release `apk-build-433`). The owner has not yet confirmed it on the phone.
- 431: each eye shared between Home and its business page; a synced credit payment counted once; cleaner receipt.
- 432: cancelled sales owe nothing; wrong give-back line gone; payment lists show only money paid after the sale.
- 433: POS "Miscalculated" comes off the day it is settled (plan section 87).
- The 23 Dec POS closing is now in the cloud.

Everything asked for up to 24 Dec is built. Nothing is half done in the code.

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

## Commands that work here
- Build: `gh api -X POST repos/abuhaseenat/BURHAN-Android-App-/actions/workflows/build-android.yml/dispatches -f ref=claude/sharp-noether-0w2et9`,
  then `gh run list -w build-android.yml -L 1` and `gh run watch <id>`.
- Download APK N: `gh api repos/abuhaseenat/BURHAN-Android-App-/releases/tags/apk-build-N -q '.assets[].id'`, then
  `gh api -H "Accept: application/octet-stream" repos/abuhaseenat/BURHAN-Android-App-/releases/assets/<id> > BURHAN_Business_Store_N.apk`.
  (`gh release list` does not work in cloud sessions; use `gh api`.)
- One test: see the loop in `tools/design-tests/regression/run-all.sh`. Run a long full check in the background.
- Cloud records: Supabase project `sfpaxlsarbnemzpzwylt`, tables such as `pos_records` (app fields are in
  `legacy_data`). SELECT only unless the owner agrees to a change.

## Traps already met
- A credit payment from the cloud has a different id from the phone's copy; match on `legacy_data.id`.
- POS "short" (closing - expected) and the day's gain (`posResult`) are now different numbers. Use
  `posShortResult` for what is missing and `posResult` for gain.
- Test Chromium on `file://` can lose the last `localStorage` write if reloaded at once; wait before reload.
- A push to `main` starts an APK build of the old code. Use `[skip ci]` for notes on `main`.
- This repo is **public**. Never put real names, phone numbers or keys in it. Some older test files and history
  still hold a real name and number. The owner was told on 24 Dec and has not decided about making it private.

## New account checklist (for the owner)
- Connect GitHub with push access to this repo. Without it nothing can be saved or built.
- Connect Supabase ("BURHAN testing") so records can be checked.
- Never paste keys or passwords in chat.
