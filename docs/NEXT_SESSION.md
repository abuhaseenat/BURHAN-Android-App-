# Continue from here (new session, any account)

The owner should not have to explain anything. Read `CLAUDE.md`, then this file.
Work on branch `claude/sharp-noether-0w2et9` only. `main` is old.
Read `docs/REDESIGN_PLAN.md` only for the part you are working on.

## Owner's standing rules
- Read these notes at the start of each chat.
- Owner builds on a phone: simple English, one step at a time.
- Check the existing code before changing it; don't break what works.
- After each job, ask before building the APK, and update these notes (done, left, problems).

## Done (25 Dec 2026)
- APK 437 installed: share line, phone book button, delete fix, picture upload fix.
- **In the code, not yet in an APK:** Stock keeps the owner's place (after leaving, after the app lock,
  after saving an edit, after restart) and has a "By category" grouped view. Tested in a headless
  browser with a simulated lock (script in the chat: scroll, leave, lock, edit, reload).

## Waiting / left
1. Ask the owner, then build the APK. Then owner checks place-keeping with the real app lock.
2. Owner to confirm: new picture on Rubber Shoes 122 reached the cloud and Hub; then redo others
   (remove picture, Update, add, Update). Delete the Two-Tone Ladies Handbag again.
3. Owner checks: phone book button, eye buttons on the Money screen.
4. `hideamt-test` is flaky. Add `homeshare-test` to `run-all.sh`; update plan and `CLAUDE.md`.
5. `lendfix-test` fails between midnight and 1 AM Nigeria time.

## Working from Claude chat (no Claude Code subscription)
- The GitHub connector saves small files; it cannot save workflow files or start workflows.
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  commits and removes the script. Then pull, run `scripts/check-*.mjs` and tests before any APK.
- The chat can download release APKs; check their contents (build 436 was old code, don't install).
- It cannot open the Supabase web address, so the Hub cannot be viewed from it.

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
