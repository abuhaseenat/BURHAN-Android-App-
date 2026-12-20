# BURHAN Business Store: start here (same as CLAUDE.md, for other assistants)

Read this file first, then `docs/REDESIGN_PLAN.md`: section 1 (the owner), section 2 (rules),
and the last sections (newest state). The plan is the full history; this file is the summary.

## The owner
- Runs BURHAN Business Store in Kaduna, Nigeria. No programming knowledge. Uses only an Android phone.
- Talk in short, simple sentences, no jargon. Often listened to aloud.
- Talk before big work. Propose ideas. Never change, replace or hide a working function without asking first.
- No mockup pictures unless asked. Build an APK only when the work is done and fully tested.

## What the project is
- **App**: Capacitor Android app. Main file `www/index.html`, plus layer files `www/burhan-*.js` and
  `www/burhan-stage2.css` (hand-edited; reference copy `tools/design-tests/stage2.src.css`, never rebuild it).
  Native shell code: `www/android-shell.js`.
- **Hub** (customer website): `hub-site/index.html`, on Cloudflare Pages (project `burhan-style-hub`,
  https://burhan-style-hub.pages.dev). The owner uploads a zip themselves or `deploy-hub.yml` deploys it.
- **Cloud**: Supabase project **"BURHAN testing" (`sfpaxlsarbnemzpzwylt`)**. This is the project the shop uses.
  Decision (19 Dec 2026): stay on it for real work. **Never touch** the paused project `pfczgroysskauzdttusw`.
  Database changes live in `supabase/migrations/`, cloud functions in `supabase/functions/`.
- Free plan only: 500 MB database, 1 GB storage. Keep the project cost-free.

## Secrets
Never ask the owner to paste a key in chat. Keys are GitHub secrets (names only):
`ANDROID_KEYSTORE_BASE`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`, `GOOGLE_SERVICES_JSON`,
`SUPABASE_ACCESS_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`.

## How to build the APK
Run the workflow `build-android.yml` on the work branch, e.g.
`gh api -X POST repos/abuhaseenat/BURHAN-Android-App-/actions/workflows/build-android.yml/dispatches -f ref=<branch>`.
It makes a release `apk-build-N` with `BURHAN_Business_Store_Update.apk`. Send it to the owner as
`BURHAN_Business_Store_N.apk`. Never commit APKs, `www/android-shell.bundle.js` or videos.
Cloud functions: the owner keeps the `SUPABASE_ACCESS_TOKEN` secret empty on purpose and deploys
themselves; a session can also deploy with the Supabase tools. Don't ask the owner to add that secret.

## How to test (before every APK)
`bash tools/design-tests/regression/run-all.sh` (needs node, playwright with chromium, python3).
Every line must end with `[]`. Simulator tools are in `tools/design-tests/` (seed data in `seed.js`,
Back-button simulator in `tools/design-tests/sim/back.js`). `opening-record.js` films the opening,
`regression/imgdiff.py` compares two picture folders, `regression/deadcss.js` finds unused styles.

## Hard rules
- No offline sales. Unavailable stock must never pass checkout.
- Commits: no AI model names. Don't open pull requests unless the owner asks.
- Work on a separate `claude/...` branch. Latest work branch: `claude/sharp-noether-0w2et9`.

## State on 19 Dec 2026
- Final app: **APK 406**. The owner says it is ready.
- Decided: stay on the testing Supabase project; Hub home delivery stays "Coming soon";
  no order editing after a customer orders (reject and let them reorder); keep the current opening animation.
- Lesson: no infinite animation on cards, lists or anything that scrolls (APK 404/405/409 flicker). Since APK 410 card edges are still (no spinning light). Test flicker fixes on the owner's phone.
- **Test data deleted (19 Dec 2026, owner's order, no backup)**: all products, sales, orders, money records,
  activity, sync history, backups and every storage file (141 photos, 40 backups). Kept: the business, the 2 staff/owner
  logins, the website settings, and 5 real categories (Male Foreign Shoes, Female Shoes, Bags, Jewellery, Uncategorised; 5 junk test ones deleted). Owner cleared the phone and signed in: cloud stayed empty. The one-time cloud job `storage-wipe-once` was switched off
  (it only answers 410 now). Phones must have the app's storage cleared, then sign in again, or old records come back.
- Phone reminders (APK 407): 7:30 AM morning, orders 5 times a day, stock 12:30, charging 5 PM, close the day 9:30 PM, summary 10 PM; all in `www/burhan-notify.js`. New website orders ring at once through Firebase (`public-order-create` → FCM).
- Partner share (APK 408): brother gets a weekly % of all charging money, paid Fridays, rounded down to thousands; pause/resume; ends when he collects his money. `www/burhan-share.js`, plan section 67.
- Later (optional): slowly clean the big `www/index.html` (old wrappers still in it), phone alerts for new
  orders (needs a free Firebase account set up by the owner).
