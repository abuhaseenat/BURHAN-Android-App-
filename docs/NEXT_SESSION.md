# Continue from here (new session, any account)

The owner should not have to explain anything. Read `CLAUDE.md`, then this file.
Work on branch `claude/sharp-noether-0w2et9` only. `main` is old.
Read `docs/REDESIGN_PLAN.md` only for the part you are working on.

## Owner's standing rules
- Read these notes at the start of each chat.
- Owner builds on a phone: simple English, one step at a time.
- Check the existing code before changing it; don't break what works.
- After each job, ask before building the APK, and update these notes (done, left, problems).

## Done, **in the code, not yet in an APK** (25 Dec 2026)
- Product delete: was refused as `product_changed_before_delete`; phone now sends the cloud's own row.
- Changed pictures were never uploaded (edit form set `product.photos` before the change check, so
  `photoRevision` stayed old). `burhanPersistProductPhotos` now compares with the stored pictures;
  removing all pictures also marks a change. Reproduced and tested in a headless browser.
- APK 435 (installed) has the Today card share line and the phone book button.

## Waiting / left
1. Ask the owner, then build the APK.
2. After install: pictures changed earlier were never sent. For each (e.g. Rubber Shoes 122, Foreign
   Shoes 128): remove the picture, Update, add it again, Update. Then check the Hub.
3. After install: delete the Two-Tone Ladies Handbag again.
4. Owner checks: phone book button, eye buttons on the Money screen.
5. `hideamt-test` is flaky. Add `homeshare-test` to `run-all.sh`; update plan and `CLAUDE.md`.
6. `lendfix-test` fails between midnight and 1 AM Nigeria time.

## Working from Claude chat (no Claude Code subscription)
- The GitHub connector saves small files; it cannot save workflow files or start workflows.
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  commits and removes the script. Then pull and test before any APK.
- The chat's machine cannot open the Supabase web address, so the Hub cannot be viewed from it.

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
