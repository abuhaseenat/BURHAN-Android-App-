# Continue from here (new session, any account)

Paste this into a new session:

> Continue BURHAN from my GitHub repo `abuhaseenat/BURHAN-Android-App-`, branch `claude/sharp-noether-0w2et9`.
> Read `docs/NEXT_SESSION.md` and `CLAUDE.md`. Then tell me what is open, in short, simple sentences.

## Where we stopped (23 Dec 2026, night)
- Latest app: **APK 432** (release `apk-build-432`). The owner has not yet confirmed it on the phone.
- Done in 431: each eye is shared between Home and its business page; a credit payment synced from the cloud is
  counted once; cleaner receipt. (Plan section 85.)
- Done in 432: cancelled sales owe nothing; the wrong give-back line leaves the statement; Recent payments and
  Payment history show only money paid after the sale. (Plan section 86.)

## Open work, in this order
1. **Check APK 432 with the owner.** The customer fixed on 23 Dec should owe ₦4,000 only, her deposit should show
   once in the statement (closing ₦122,823 if nothing new), and Recent payments should be empty.
2. **Today's POS closing (23 Dec) was not in the cloud** when last checked, though the phone showed the day closed.
   Ask if the app says Synced. If not, find why (look at the sync queue and conflicts) before anything else.
3. **"Miscalculated" in POS: waiting for the owner's "yes".** Today it only labels the short day and stops the
   reminder. The owner expects the short to come off the day they settle it. Proposal shown to them:

   | | Now | After |
   |---|---|---|
   | Short day (21 Dec) | −₦1,846 | ₦0 |
   | Day it is settled (23 Dec) | +₦4,201 | +₦2,355 |
   | Month total | +₦6,002 | +₦6,002 |

   Plan if they say yes:
   - Read `www/burhan-posday.js` (`settle`, `totals`) and every place that reads `posResult` (index.html, Home,
     records, reports, close the day, charts).
   - Save the settle date on the record (for example `miscalcOn`). Count the short on that day, not on the short day,
     in ONE shared function so all screens agree. Month totals must not change when both days are in one month.
   - Handle: settled the same day (no change), settled in a later month, changed later to loss or missing,
     the record edited again, and records already marked `miscalc` without a date (ask the owner which day).
   - Extend `tools/design-tests/posday-test.js` with the numbers above.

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
