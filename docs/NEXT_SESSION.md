# Continue from here (new session, any account)

The owner should not have to explain anything. Read `CLAUDE.md`, then this file.
Work on branch `claude/sharp-noether-0w2et9` only. `main` is old.
Read `docs/REDESIGN_PLAN.md` only for the part you are working on.

## Owner's standing rules
- Read these notes at the start of each chat.
- Owner builds on a phone: simple English, one step at a time.
- Check the existing code before changing it; don't break what works.
- After each job, ask before building the APK, and update these notes (done, left, problems).

## Done (24 Dec 2026), in the code
- Home Today card shows normal daily income, with a small "Brother's share sent" line on the day it is paid.
  Week and month still take the share off.
- Sell checkout: small phone book button beside the Phone box (`native/contact-picker`).

## Waiting: APK
- First build failed at `assembleRelease`. Likely cause (error text not seen): the contact picker lacked
  the appcompat library. Added; owner to run `build-android.yml` on this branch again.
- If it fails again, ask for a screenshot of the lines under "What went wrong".

## Left to do
1. After install, owner checks: Today card, phone book button, eye buttons on the Money screen.
2. `hideamt-test` passes sometimes and fails sometimes (sync credit). Look into it.
3. Add `homeshare-test` to `run-all.sh`; add a line to the redesign plan and `CLAUDE.md`.
4. Sync asked "need your choice" on the open POS day (23 Dec night). Not investigated.
5. `lendfix-test` fails between midnight and 1 AM Nigeria time (money move gets the UTC date).

## Working from Claude chat (no Claude Code subscription)
- The GitHub connector saves small files; it cannot save workflow files or start workflows.
- To change a big file: save `docs/pending/<name>.py` (exact-match edits). The `Apply` job runs it,
  commits and removes the script. Then pull and test before any APK.
- Build the test bundle `www/android-shell.bundle.js` first, or tests report "file not found".

## Decisions
- The 45,000 "Wrong transaction" expense (22 Dec) is a real loss put under product money. **Leave it.**

## How we work
1. Understand first: read the code and, for wrong numbers, the cloud records (project `sfpaxlsarbnemzpzwylt`, SELECT only).
2. Talk before changing how money is counted or changing or hiding a working function.
3. Small clean changes. Test with made-up names: this repo is **public**. Never put keys in it.
4. A push to `main` builds the old code; use `[skip ci]` there.
