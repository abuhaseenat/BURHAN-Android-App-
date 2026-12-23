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

## Newest state (23 Dec 2026)
**Start with `docs/NEXT_SESSION.md`**: where we stopped (APK 432), open work and how we work.

## State on 20 Dec 2026
- 23 Dec (later): doubled credit payment fixed, cleaner receipt, eyes joined between Home and business pages (plan section 85). Not yet checked on the phone.
- 23 Dec: **one eye on each money card**, choice remembered after closing (plan section 84). APK 430 built (also adds the shop website link to customer messages); not yet checked on the phone.
- Previous app: **APK 427** (in use since 406; 407 reminders, 408 partner share, 409 empty-shop fix, 410–413 card animations).
- Decided: stay on the testing Supabase project; Hub home delivery stays "Coming soon";
  no order editing after a customer orders (reject and let them reorder); keep the current opening animation.
- Card animations (owner's choice, plan sections 69–71, code at the end of `www/burhan-motion.js` and `www/burhan-stage2.css`):
  a small comet light goes round each card's edge (Web Animations transform, runs on the graphics chip), card edges breathe softly,
  a thin slow shine on the big Home card, a random one-off shine on one card at a time, a soft glow when a card is tapped.
  Day mode shines are gold. The soft rise on opening was removed (413).
- Lesson: big moving layers on many cards flicker on the owner's phone (APK 404/405/409: a spinning layer twice the card's size).
  Only animate transform/opacity of small things; never use offset-path or anything the main thread must drive (it stops while swiping, APK 412).
  If flicker comes back, switch off first the breathing edges (`bzEdgeBreathe`), then the comets. Test on the owner's phone.
- **Test data deleted (19 Dec 2026, owner's order, no backup)**: all products, sales, orders, money records,
  activity, sync history, backups and every storage file (141 photos, 40 backups). Kept: the business, the 2 staff/owner
  logins, the website settings, and 5 real categories (Male Foreign Shoes, Female Shoes, Bags, Jewellery, Uncategorised; 5 junk test ones deleted). Owner cleared the phone and signed in: cloud stayed empty. The one-time cloud job `storage-wipe-once` was switched off
  (it only answers 410 now). Phones must have the app's storage cleared, then sign in again, or old records come back.
- POS day (APK 415, plan section 73): expected = opening + added − withdrawn − POS expenses + moves in. Short money is settled as
  found / loss (with reason) / missing, or 'check later' (bell + 7:35 AM reminder). Product title is optional and stays empty if left empty.
- Total business money (APK 416, plan section 74): Home card + a line on each business page, `www/burhan-worth.js`. Expenses have a Personal category. Product title has a Paste button.
- APK 417 fixed a freeze (plan section 75): the bell looped forever when its to-do list became empty. Never re-set an attribute a MutationObserver watches without checking it changed.
- Market trip (APK 418, plan section 76): final price after discount per shop, fix products of a finished shop, WhatsApp to shops and suppliers.
- Product numbers (APK 419, plan section 77): `productCode` 101, 102… for writing on boxes, typed in Sell/Stock search; Sell has a size filter. `www/burhan-codes.js`.
- Cloud backups (APK 420, plan section 78): automatic at first open each day + a midday one after 1 PM. Trips, money lent, suppliers, share and sizes are only in these backups (not live tables).
- Sorting (APK 421, plan section 79): undo a sort, split into styles, skip for now; photo camera/gallery choice; pull windows down to close (`www/burhan-sheetdrag.js`).
- Refused credit sales (APK 423, plan section 80): debt payment ids made uuid in the cloud; a refused sale is put back without sending '+stock' to the cloud. Never restore business data with plain localStorage.setItem: use `burhanRestoreQuietly`.
- Fix money lent (APK 424, plan section 81): Fix/Delete on Money lent History records (`www/burhan-lendfix.js`). A full cloud check of sales/credit/expenses/products passed with no data changed.
- Edit everywhere + fixes (APK 428, plan section 83): Fix this sale, fix credit payments, money moves, share payments; checkout button fix; requests share to supplier/WhatsApp; pull-down closes trip and requests fully.
- Returns, photos, requests (APK 427, plan section 82): return items or cancel a sale from the receipt (`www/burhan-return.js`); full-screen product photos (`www/burhan-photoview.js`); customer requests with deposits and shop needs, owner only (`www/burhan-requests.js`); credit sale needs only the name. Product videos: owner said not now.
- Phone reminders (APK 407): 7:30 AM morning, orders 5 times a day, stock 12:30, charging 9 PM, close the day 9:30 PM, summary 10 PM; all in `www/burhan-notify.js`. New website orders ring at once through Firebase (`public-order-create` → FCM).
- Partner share (APK 408): brother gets a weekly % of all charging money, paid Fridays, rounded down to thousands; pause/resume; ends when he collects his money. `www/burhan-share.js`, plan section 67.
- Later (optional): slowly clean the big `www/index.html` (old wrappers still in it), phone alerts for new
  orders (needs a free Firebase account set up by the owner).
