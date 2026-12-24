# Continue from here (new session, any account)

The owner should not have to explain anything. Read `CLAUDE.md`, then this file.
Work on branch `claude/sharp-noether-0w2et9` only. `main` is old.
Read `docs/REDESIGN_PLAN.md` only for the part you are working on.

## Owner's standing rules
- Read these notes at the start of each chat.
- Owner builds on a phone: simple English, one step at a time.
- Check the existing code before changing it; don't break what works.
- After each job, ask before building the APK, and update these notes (done, left, problems).

## Done (24 Dec 2026)
- Latest app: **APK 433**. Owner confirmed its fixes are all working.
- Owner chose: brother's share still counts in the gain, but must not look like a loss on the Home gain card.
- Change written and checked with one quick test (share only: not red; share plus another expense
  that makes a real loss: red).

## Left to do
1. **Apply the change** (not yet in the app code): `python3 docs/pending/home-share.py`, add a test
   `tools/design-tests/homeshare-test.js` to `run-all.sh`, run the full checks, update plan and `CLAUDE.md`,
   delete `docs/pending/`. Then ask the owner before building the APK.
2. Sync asked "need your choice" on the open POS day (23 Dec night). Not investigated.
3. `lendfix-test` fails between midnight and 1 AM Nigeria time (money move gets the UTC date). Check whether
   lending from POS in that hour is counted.

## Problems and decisions
- Claude chat (not Claude Code; the owner's subscription for it ended): reads and saves small files through
  the GitHub connector, `git push` has no login, and it has no tool to start a workflow.
  Idea, not set up yet: a GitHub Actions job applies the script; the owner taps Run workflow for the APK.
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss the owner put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function. Show "Now / After" with their numbers.
3. Small clean changes. Repairs must be safe to run twice.
4. Test with made-up names and phone numbers: this repo is **public**. Never put keys in it.
5. All checks before any APK: `bash tools/design-tests/regression/run-all.sh` (every line ends `[]`).
6. APK: run `build-android.yml` on the work branch (see `CLAUDE.md`), give it as `BURHAN_Business_Store_N.apk`.

## Traps
- A cloud credit payment has a different id from the phone's copy; match on `legacy_data.id`.
- Use `posShortResult` for money missing, `posResult` for gain.
- Test Chromium on `file://` can lose the last `localStorage` write if reloaded at once.
- A push to `main` builds the old code; use `[skip ci]` there.
