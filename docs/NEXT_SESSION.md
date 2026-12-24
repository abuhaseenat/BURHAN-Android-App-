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
- APK 433 fixes confirmed working by the owner.
- Home gain card (`www/burhan-home.js`): a period below zero only because of the partner share is still
  counted, but not red, no down badge, and says "after ... brother's share". **In the code, not yet in an APK.**
- Test `tools/design-tests/homeshare-test.js` passes. Feature tests, contrast, views, empty start, bell,
  notify, journey, Back and source checks passed.

## Left to do
1. Ask the owner, then build the APK (owner taps Run workflow on `build-android.yml`, choosing this branch).
2. Add `homeshare-test` to `run-all.sh`; add a line to the redesign plan and `CLAUDE.md`.
3. Sync asked "need your choice" on the open POS day (23 Dec night). Not investigated.
4. `lendfix-test` fails between midnight and 1 AM Nigeria time (money move gets the UTC date).

## Problems
- In the chat's test machine `modals.js` crashes and times out, the same with and without this change.
  `home-return.js` prints the same style line with both. `audit.js` gave no result there.

## Working from Claude chat (no Claude Code subscription)
- The GitHub connector saves small files; it cannot save workflow files or start workflows.
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  checks only `burhan-home.js` syntax, commits and removes the script. Then pull and test before any APK.

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
