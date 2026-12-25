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
- **APK 437** given to the owner: Today card share line, phone book button, product delete fix,
  changed-pictures-upload fix. Install and phone checks not yet reported.
- Build 436 was old code (none of these features). **Do not install it.** Check an APK's contents before
  giving it out.

## Waiting / left
1. Owner installs 437 (check sync first).
2. Pictures changed earlier were never sent. For each (e.g. Rubber Shoes 122, Foreign Shoes 128):
   remove the picture, Update, add it again, Update. Then check the Hub.
3. Delete the Two-Tone Ladies Handbag again.
4. Owner checks: phone book button, eye buttons on the Money screen.
5. `hideamt-test` is flaky. Add `homeshare-test` to `run-all.sh`; update plan and `CLAUDE.md`.
6. `lendfix-test` fails between midnight and 1 AM Nigeria time.

## Working from Claude chat (no Claude Code subscription)
- The GitHub connector saves small files; it cannot save workflow files or start workflows.
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  commits and removes the script. Then pull, run `scripts/check-*.mjs` and tests before any APK.
- The chat can download release APKs and give them to the owner.
- It cannot open the Supabase web address, so the Hub cannot be viewed from it.

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
