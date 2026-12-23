# BURHAN Business Store: Redesign Plan & Handover

This is the single source of truth for continuing the work. A new session should
read this whole file first, then continue from **"Where we are now"**.
Last updated: 23 Dec 2026. **Newest state: the last section (84) and `CLAUDE.md`.** Section 11 below is old history.

---

## 1. Who you are working with (read first)

- The owner runs BURHAN Business Store in Kaduna, Nigeria. They have **no programming
  knowledge** and work **only from an Android phone**.
- **Communication rules:**
  - Short, simple messages and short sentences. The owner often listens to replies
    read aloud (text-to-speech), so avoid long lists, jargon and code words.
  - Explain *what changed for them*, not how the code works.
  - Have a conversation before big work. Ask, listen, propose. Don't rush ahead.
  - The owner wants **ideas** ("ideas bro ideas"): propose professional
    improvements, not just simplifications.
- **Save tokens:**
  - **Do not make mockup pictures unless the owner asks.**
  - Keep messages short.
  - Build an APK **only when a full stage is done** and tested ("stop pushing builds
    until we have something solid to test").
  - Prefer the owner's screenshots over videos.
- Work moved over from ChatGPT. ChatGPT left many stacked patches. The owner
  explicitly does **not** want more patching.

## 2. Our rules (agreed with the owner)

1. **Never change, replace or hide any working function without telling the owner first.**
   This is the most important rule. The owner gave full authority to make the app better
   and more professional, "not just simpler".
2. **No more patches.** The redesign is built as clean layers. Old repeated code is
   removed only after the new code is proven, and the owner is told each time.
3. **Test everything** before giving the owner an APK (see section 9).
4. **Work on a separate branch**, never directly on the owner's old branches.
5. **Short messages.**
6. Ignore ChatGPT's old restriction list. These rules replace it.

Hard constraints:
- **Cost-free project.** Respect the Supabase free plan: 500 MB DB, 1 GB storage.
  Keep heavy or owner-only data local and in backups. Calculate charts and reports on
  the phone.
- Never ask the owner to paste secrets or tokens in chat. Use GitHub secrets only.
- Supabase: only touch the **"BURHAN testing"** project (`sfpaxlsarbnemzpzwylt`).
  **Never touch** the paused project "BURHAN business store." (`pfczgroysskauzdttusw`).
  That one is for real shop data later, when everything will be moved there.
- **All current data is test data**, so pictures not matching names is expected.
- **Do not put the Hub live on Cloudflare** until the owner says so. The app redesign
  comes first, because the Hub might get new features from it.
- No offline sales. Unavailable stock must never pass checkout.
- Commits must not contain model names. End commit messages with the
  Co-Authored-By / Claude-Session lines from the session instructions.
- Don't open a pull request unless the owner asks.

## 3. Repository & delivery facts

- Repo: `abuhaseenat/BURHAN-Android-App-` (the trailing dash is part of the name).
  Default branch `main`. The owner's old dev branch is `burhan-business-hub-phase`.
- **Current working branch: `claude/app-redesign-stage1`.** It is based on
  `claude/hub-v64-master`, where the two halves of the app were joined:
  `burhan-business-hub-phase` plus `deployment/app-stable-2026-12-10`, with all the
  money/stock/sync fixes from both.
  - Latest commits: `9b88494` (Stage 1 fixes plus animation) and `32fc2da`
    (Stage 1 style layer).
- The app is a Capacitor 8 Android wrapper. `webDir` is `www`. The whole app is in
  **`www/index.html`** (~1.8 MB, a single file built from ~47 stacked patch scripts;
  27 functions are redefined several times, and the newest one wins).
- **Hub:**
  - Files: `www/style-hub.html` and `hub-site/index.html`. They must stay identical.
  - Version: v64 plus fixes. The owner has a copy named "v67 latest".
  - Not live yet. A Cloudflare connector is available for when the owner says go.
- **APK builds:**
  - Workflow `.github/workflows/build-android.yml`. Start it with `workflow_dispatch`
    on the branch:
    `gh api -X POST repos/abuhaseenat/BURHAN-Android-App-/actions/workflows/build-android.yml/dispatches -f ref=<branch>`
  - The APK is signed with the permanent key (GitHub secrets), so it installs over
    the old app and keeps data.
  - Each build publishes a GitHub **release** `apk-build-N` with
    `BURHAN_Business_Store_Update.apk`. Download it with the REST asset API, not
    `gh release download`, which uses GraphQL and is blocked.
  - Build artifacts auto-delete after 14 days.
  - Last builds: **374** (Stage 1) and **375** (Stage 1 fixes plus animation).
- Before every build, CI runs these checks. Run them locally first:
  `node scripts/check-android-startup.mjs`, `check-sync-atomic-rejection.mjs`,
  `check-online-checkout-guard.mjs`, `check-sale-price-regression.mjs`.
- Other workflows:
  - `package-hub-test.yml`
  - `deploy-supabase-functions.yml`: needs secret `SUPABASE_ACCESS_TOKEN`, which is
    **not added**. Functions were deployed with the Supabase connector instead.
  - `android-startup-tests.yml`
- Supabase edge function **`public-order-status`** is deployed on the testing project.
  It lets the Hub's "My orders" show Waiting / Accepted / Completed / Rejected /
  Cancelled, but only when the phone number matches.
  The Dec 10 photo-delivery fixes were already deployed.

## 4. The business (how the owner actually works)

- One shop, 3 businesses in one app:
  1. **Products**: shoes (male/female handmade, others), bags, female jewellery and
     accessories.
  2. **POS** (money transfer/withdrawal service).
  3. **Phone charging** service.
- **POS:** only the **opening and closing totals** are recorded each day.
  Closing total = cash + account balance (these switch a lot, so only the total matters).
  - Gain = closing − opening − float added + float withdrawn.
- **Charging:** only the **daily income total** is recorded (not per phone).
  - Small cash taken out (₦100–200 out of ₦3–4k) is just kept as profit.
  - Big withdrawals (e.g. buying chargers) are recorded as **expenses**.
    No change wanted here.
- **Cash** for POS, Charging and Products is kept **physically separate**.
- **People:**
  - The owner records most things.
  - **Staff** (on a different phone) may record **POS totals and Charging income**
    when the owner can't close the shop.
  - Every record must show **who** saved it.
  - Possibly more staff later. **No second shop.** No receipt printing for now
    (receipt sharing and semi-automatic WhatsApp sharing are enough).
- **Lending (Money Lent) and Funds Held for others are owner-only.** They are stored
  **only on the phone and in backups, by design**, to save cloud space. The same goes
  for productFinance, heldSales and suppliers.
- **Reports:** mostly daily. Sometimes monthly and previous months.
- **The owner's biggest ambition: a "product bank account" inside the app.** It would
  work like a real bank account:
  - deposit and withdraw
  - transfer between POS, Charging, Product and Personal money
  - pay suppliers and restock straight from it
  - a statement with running balance, by day or month, shareable as PDF

  The existing "Product Funds" is the start of this. It is owner-only and stored
  locally and in backups.
- The ChatGPT master brief also asks for:
  - receipts in **Moniepoint / OPay style**
  - a "three books" cash discipline (daily cash movement, daily sales, daily cash)
  - transfers between money pots must **not** count as income

## 5. Design decisions (final)

- **Colours (palette "A"):** navy plus **copper-amber** (not red-orange; the owner
  said "I don't want it too red") plus gold.
  - **Night:** background `#0B1622`, cards `#122233`/`#172A3D`, text `#EEF3F7`.
    Action copper `#C27A22` with the metallic gradient
    `linear-gradient(100deg,#9C5B17,#C27D25 50%,#85501A)` and a gold border `#D9A24A`.
    Money in gold `#F2C25B`, gain `#3BCB8B`, loss `#F26D6D`.
  - **Day:** background `#F2F4F7`, white cards, text `#0E2133`. Action is a **clean
    amber** `linear-gradient(180deg,#D4802C,#BC671B)` with no gold border. The owner
    said the metallic copper "looked off" in day mode, so this replaced it.
    Gold text `#A9680C`.
  - Colour jobs: navy = background, copper = buttons/actions, gold = money and logo,
    green = gain, red = loss.
- **Day / Night / Auto** for the whole app. Auto = Day from 6 am to 6 pm.
  - The switch is at the top of the side menu (☰).
  - Stored in localStorage `burhan_theme_mode`.
- **Icons:**
  - New duotone line icon set (`www/burhan-icons.js`) replaces the old 3D images
    across the app.
  - **Pending owner choice:** for the 4 big home cards, **A = keep the owner's 3D
    icons** (recommended) or **B = new line icons**.
    See `docs/design/stage2-home-cards-A3d-vs-Bline.jpg`.
- **Animation (owner asked: "makes the app look alive"):**
  - cards slide in one after another on each page
  - press-in on tap
  - big money amounts count up
  - soft breathing gold glow on the main money cards
  - a light sweep over the copper buttons
  - a pulsing LIVE dot
  - a bounce on the bottom bar
  - pop-ups rise in

  It respects the phone's reduced-motion setting. Keep it light.
- **Readability is mandatory.** The owner said: "make sure all the writing are
  readable". Every text, on every screen, tab and pop-up, for owner and staff, in
  both modes, must pass the contrast check (section 9).
- **Dates:** `15 Dec 2026`, `13 Dec 2026, 11:28 AM`.
- **Negative money:** `−₦3,000` (not `₦-3,000`).

## 6. Approved ideas (all approved, with the owner's notes)

1. Colour samples shown → picked A, with copper-amber.
2. 👁 **Hide-amounts** button (hides all money when customers are near).
3. **Day / Night / Auto** for the whole app. ✅ Done in Stage 1.
4. **Real charts**: a 7-day bar chart per business and a monthly trend line. The
   current home bar chart is **fake decoration** and must be replaced.
5. **"Compared with yesterday"** ↑/↓ arrows on the main numbers.
6. **Success screen**: animation plus vibration after every save.
7. **Guided "Close the day"**:
   - enter the POS closing total (optionally type cash + account and the app adds
     them up)
   - enter the Charging income
   - the app shows the day's result
   - when staff close, the owner gets a summary on WhatsApp

   **No separate physical cash count**: the owner only enters totals.
8. **Nightly summary notification** ("Today ₦12,500 gain: POS …, Charging …,
   Products …").
9. **Missed-day reminder** ("Yesterday's POS closing is missing").
10. **Size/colour grid** for shoes: see each size and colour and its stock at a glance.
11. **Best sellers and slow movers** (nothing sold in 60 days). Do it if it's not a
    hassle; it's computed on the phone.
12. **"What to buy" list** from low stock, sendable to a supplier on WhatsApp. If not
    a hassle.
13. **Supplier book**: who you buy from, purchases, what you owe them.
14. **Faster selling**: best sellers first, size chips, 2–3 taps. If not a hassle.
15. **Product bank account** (see section 4). Top ambition.
16. **Below-cost warning.** The current app only changes the profit colour to red.
    **Keep that** and add the message "Selling ₦500 below cost". Selling is still
    allowed.
17. **Monthly target** with a progress bar on Home.
18. **Daily staff report**: what each staff member recorded.
19. **Owner approval for staff edits and cancels** (e.g. "Edit sales" is on for staff
    now, which is risky).
20. **Customer book**: repeat customers, purchases, credit, and a WhatsApp "New
    arrivals" message. If not a hassle.
21. **Hub orders in one tap**: accept → the sale is created → WhatsApp confirmation
    to the customer. **Owner's addition:** the customer also gets a WhatsApp
    **"collected" or "delivered"** notice.
22. **One search for everything** (products, customers, sales, receipts). Undecided:
    show the owner the plan first.
23. **Undo** for a few seconds after a save or delete.
24. **Clear no-internet message**: "Sales paused: no internet", plus what still works.
25. **Month lock**: closed months can't change by accident; the owner unlocks them.
    Deleting already needs a reason and goes into history; this is an extra layer.
26. **Before/after on edits**: every change shows the old and new value.
27. **Stock count mode**: count the shelves; the app shows the differences and fixes
    them with the note "stock count" (like Adjust, but for all products at once).
28. **Weekly health check** (negative stock, odd balances, etc.).

Other approved requests:
- **Android push notifications even when the app is closed** (when data is on), for
  the owner and for staff according to their permissions. Use Firebase Cloud
  Messaging (free); it needs a one-time Google/Firebase setup guided for the owner.
- **Backup improvements:**
  - Take product photos out of backups (they're in the cloud already). Each backup
    goes from ~5.5 MB to under 1 MB. There are 36 backups, about 105 MB of the 1 GB.
  - Run the automatic daily backup when **staff** open the app too (currently owner
    only).
- **Staff permissions:** keep them all, but check them.
  - "Add activity history" must **always be on and hidden** from the list.
  - "Manage without View" (staff record but can't see past records) is fine, but staff
    must be able to **fix their own entry from today**.
  - "Edit sales" needs owner approval (idea 19).
  - Combine both ideas: staff **see** buttons they can't use, **greyed out**, instead
    of getting "Access restricted" after tapping.

## 7. Stages

| Stage | What | Status |
|---|---|---|
| 1 | New style layer: colours, Day/Night/Auto, icons, readable text, date and money formats, visible bug fixes, animation | ✅ Done. APK 375 given to the owner |
| 2 | New Home and bottom bar, plus the new sale flow (see section 8) | ✅ Done. APK 376, clean-up in 377 |
| 3 | Rebuild each section one by one: Stock, POS, Charging, Money (Lending, Credit, Expenses), Reports, Settings. Includes the smaller inner icons (⚡, coin badges, etc.) | ✅ Done (sections 15 and 16). APK 378, full rebuilds in the next APK |
| 4 | New functions (ideas list, product bank account, Close the day, notifications, staff approval, backup slimming, month lock, stock count, etc.) | To do |
| 5 | Receipts in Moniepoint/OPay style | To do |

One APK per finished stage, after full testing.

## 8. Stage 2 agreed design

Pictures: `docs/design/stage2-*.jpg`.
ChatGPT references (inspiration only, we lead): `docs/design/ref-*.jpg`.

**Home**
- Top bar: menu, logo, 👁 hide-amounts, bell with count.
- Greeting with the **owner's real name**, not "Admin" (the test name is Abdulsalim),
  an **"Owner"** label (or the staff role), the date, and a **"Synced"** label.
- Period picker: **Today / This week / This month**.
- Hero card: **Today's gain for all 3 businesses**, ▲/▼ % vs yesterday, a **real
  7-day chart**, and the split Products / POS / Charging. Tap for breakdown (keep the
  existing breakdown sheet).
- **A 2×2 grid of big cards** (owner's chosen card style, from
  `ref-user-home-cards-2x2.jpg`): **POS Float, Charging, Products/Shoes, Expenses**.
  Expenses replaces Money Lent.
  - Each card: big icon, name, amount in gold, label, a small "today" line
    (e.g. "+₦3,500 today"), and a › arrow.
- **Money** row: Money lent (outstanding) and Credit given (outstanding), with
  "Open Money ›".
- **Needs attention**: Hub orders waiting, missing POS/Charging records, low stock.
- Later in Stage 2: a **Close the day** card.

**Bottom bar**
- **Home · Sell · Stock · Money · More.**
- Sell is a raised round copper button in the middle.
- The active tab is filled copper.
- Reports is reached from Home and Money (and from More).

**Stock**
- Search.
- Category chips with counts.
- Strip: stock value / low / out.
- Product cards with: photo, Published/Featured labels, price, a stock chip
  (green / gold when low / red when out), the size chips with sold-out sizes crossed
  out, and the 4 actions **Restock · Adjust · History · Edit**.

**Sale flow (4 steps, inspired by ChatGPT's reference, our features added)**
1. **Pick products:**
   - tabs Sell / Held sales (n)
   - search, category chips, best sellers first
   - grid with a big + button
   - sold-out items greyed out
   - a floating cart bar "3 items · ₦88,500 ›"
2. **Product sheet:**
   - photo gallery with thumbnails
   - size and colour chips (only the in-stock ones can be chosen)
   - quantity stepper, "Add to cart"
   - cost/profit line (owner only)
3. **Checkout:**
   - step bar Cart → Payment → Done
   - items, with the below-cost warning next to the item
   - discount (editable)
   - **Your profit (owner only)**
   - big total
   - payment **Cash / POS / Transfer / Part-Credit**
   - **Amount received → change to give** (new)
   - customer name and phone (for WhatsApp)
   - Complete Sale
4. **Done:**
   - green tick animation plus vibration
   - a branded receipt with the **amount big** and "Successful"
   - **View / Share on WhatsApp / New sale**

All existing sale rules must stay:
- cloud stock check before completing
- no offline sales
- duplicate-sale protection
- held sales
- credit via part payment
- price/cost history not changing old sales

## 9. Technical notes for the design layer

New files (all loaded at the end of `www/index.html`):
- `www/burhan-design.css`:
  - all component styling
  - every selector is prefixed `html[data-bz-theme] body:not(#bz1):not(#bz2)` to beat
    the old `!important` rules
  - theme tokens `--bz-*` for night and day
- `www/burhan-design.js`: the engine.
  - **Runtime colour re-mapper:** walks every stylesheet rule and inline style,
    classifies each colour by HSL and property, and maps it to the palette. Originals
    are kept in WeakMaps, so switching theme is reversible.
  - Also: icon swap, text fixes (dates, negative money), `money()` wrapper, the
    Appearance switch in the side menu, and a MutationObserver for re-renders.
  - API: `window.BURHAN_DESIGN.setMode('day'|'night'|'auto')`.
- `www/burhan-icons.js`: the icon set. `BURHAN_ICONS.svg(key,{tile})` /
  `.uri(key,{tile})`.
- `www/burhan-motion.js`: the animation layer.
  - page-enter stagger (watches `section.view` class changes)
  - money count-up (stops if the app changes the number itself)
  - nav bounce
- A small inline boot script in `<head>` sets `data-bz-theme` before first paint.

Lessons and gotchas (bugs already fixed; don't reintroduce them):
- A flattened gradient must stay a gradient on `background-image`
  (`linear-gradient(c,c)`). A plain colour there is silently rejected and left dark
  boxes in Day mode.
- Dark tinted **text** must not get the low-alpha "tint" used for backgrounds. It made
  Funds Held and "+1" invisible.
- Light backgrounds in Night mode become dark cards, **except** pseudo-element knobs
  (`::before/::after`, knob, thumb).
- Navy "light-theme" text (e.g. `#26384a`) becomes light at night.
- Hero cards stay navy in both modes, so their inner text and boxes are forced light.
- `swapIcons` must also check the scope element itself. When the app resets an
  `img.src`, the 3D icons came back.
- In the count-up, clamp `k` to ≥ 0. `requestAnimationFrame` time can be earlier than
  `performance.now()`, which showed "−₦323" for a moment.
- Views are shown by removing the class `hidden` (`showTab()`). On a fresh test page
  "View Stock" opens `productOverview` with the Stock tab.

**Testing toolkit:** `tools/design-tests/` (Playwright; Chromium is pre-installed in
the cloud session). Each script loads the app from a file with test data in
`seed.js`, with Supabase blocked.
- `node views.js $REPO/www/index.html <outdir> [day|night]` (use absolute paths; run from `tools/design-tests`): screenshot every view and
  print page errors.
- `node contrast.js $REPO/www/index.html day|night`: readability check of every view and
  tab. **Must report 0.** `contrast-staff.js` does the same as staff.
- `modals.js` / `modals2.js <html> <theme> <shotdir>`: open menus, pop-ups and the
  product Edit/Restock/History/Adjust forms, and check readability.
- `held.js`: Funds Held badges plus icons after theme switching.
- `motion.js`: the animation keeps the numbers correct.
- Then the 4 `scripts/check-*.mjs` regression checks.

## 10. Known small issues / later

- Native date inputs show `mm/dd/yyyy` (the phone's own picker). Needs a custom date
  picker (Stage 3).
- The home bar chart is fake. A real 7-day chart comes in Stage 2.
- The greeting says "Admin". Use the real name (Stage 2).
- Inner page icons (⚡ emoji, coin badges, small tile icons) are not yet unified
  (Stage 3).
- "Not connected" label on Website & Cloud is plain; tidy it in Stage 3.
- Test data: 20 of 26 Hub orders are "pending". The last POS record has no closing.
  Both are expected with test data.
- Old copies such as `www/BURHAN_Business_Store_V4_13_81_...html` and many stale
  branches can be tidied later. Tell the owner first.

## 11. Where we are now / next step

1. Stage 1 is finished and APK **375** was delivered. The owner liked it and reported
   the Funds Held / icons problems, which are fixed in 375, then asked for animation,
   also in 375.
2. **Waiting on the owner:** A (3D icons) or B (line icons) for the 4 home cards.
   Recommendation: **A**.
3. Then build **Stage 2** on a new branch from `claude/app-redesign-stage1`.
   Suggested name: `claude/app-redesign-stage2`.
   - Order: Home → bottom bar → Stock list → sale flow.
   - Keep every existing function reachable (rule 1).
   - Test with section 9, then one APK.

## 12. Stage 2 progress (15 Dec 2026, later)

- Owner chose **B (new line icons)** for the 4 home cards.
- Built on branch `claude/fervent-johnson-nn32j7` (not yet in an APK):
  - `www/burhan-home.js`: new Home, bottom bar (Home · Sell · Stock · Money · More), Money page, 👁 hide-amounts.
  - `www/burhan-stock.js`: new Stock list inside the existing Stock screen.
  - `www/burhan-sale.js`: new sale flow (pick → sheet → checkout → done). It only drives the app's own cart and `completeSale()`.
  - `www/burhan-stage2.css`: generated from a template with `!important` added; selectors are prefixed `html[data-bz-theme] body:not(#bz1):not(#bz2):not(#bz3)`. Loaded with `data-bz-skip` so the colour re-mapper leaves it alone.
  - All readability checks and the 4 `scripts/check-*.mjs` checks pass.
- **Owner feedback (important):** the old design looked more modern and attractive (shine, glow, animation). The redesign must not look flatter or plainer. **Pause and agree a better visual plan before building more.**
- **Add Product redesign added to Stage 2** (ChatGPT picture from the owner): 4 steps (Basic info → Sizes and colours → Price and stock → Save). Owner notes:
  - mostly the same price for all sizes and colours ("same price for all" switch on by default)
  - save progress between steps (a draft survives leaving the screen)
  - required fields clearly marked
  - stock totals and expected profit calculated automatically
  - products without variations must still be easy

## 13. Stage 2 progress (15 Dec 2026, latest)

- Visual plan agreed and built: shine back (night keeps depth fades; flattening only in day), solid glossy icons, old-style live bars with **real** daily numbers, money **green for profit / red for loss** everywhere (balances stay gold), the owner's picked card style (icon, title, amount pill, round arrow).
- Owner asked for an honest critique, then said "leave everything up to you". Calm-down pass done: one card style in Day and Night, shine only on the hero card, Sell button and pay buttons, **Needs attention** moved above the cards, smaller header logo.
- **Add Product wizard built** (`www/burhan-product.js`):
  - Steps: Basics (photos, name, category chips, sub category, description, supplier switch) → Sizes (switch; size and colour chips; stock for each; "same number for all"; total adds up by itself) → Price (cost, price, profit on one, stock value, profit if all sell, below-cost warning, low-stock alert, Hub switches for the owner) → Check & save.
  - It fills the old `#productForm` (kept hidden) and fires its own submit, so every save rule stays.
  - "Required" tags; the Next button marks missing fields in red and scrolls to them.
  - Draft kept when leaving the screen. Text survives an app restart (localStorage `burhan_add_draft_v1`); photos are kept only in memory, never in localStorage, because large photos could fill the space the app's records use.
  - The same wizard opens for **Edit**. Existing sizes/colours keep their ids and can't be dropped. Unsaved edits are kept with a banner.
  - "Copy last product" copies category, sizes, colours and prices.
  - Supplier products skip the Sizes step.
  - **One price per product** (the data model has no per-size price). If a size needs a different price, make it a separate product.
  - Auto product code was **not** added: the product has no code field, and adding one would change synced data. Ask the owner first if wanted.
- Next: Stage 3 = the same style on POS, Charging, Reports, Settings and the other older pages.

## 14. Owner clean-up round after APK 376 (15 Dec 2026)

Owner feedback on 376 and what was done:
- **Sell in the bottom bar:** no longer a raised, pulsing circle. It sits in the middle of the bar (Home · Stock · Sell · Money · More) as a gold button. Other active tabs are soft, so Sell stands out.
- **Needs attention moved into the bell:** a "TO DO TODAY" section (POS opening, POS closing, charging income) sits above the app's own order and stock alerts. The bell count includes these. The Home section is removed.
- **Number colours:** balances are plain text colour. Only profit and loss are green and red. No glowing or gradient text.
- **Blurry cards (Day):** colour fog and corner blobs removed; white cards with a crisp border and a thin coloured top edge. Night cards are solid too.
- **Zoomed stock photos:** square frame, the whole photo shows (no cropping). Same in Sell.
- **Screen shake when tapping a variation:** the Sell sheet replayed its slide-up animation on every tap. Fixed. Add Product keeps the scroll position.
- **Buttons not reacting:** every new button now presses in when tapped.
- **Back button:** the phone's back button never worked, because hidden photo-review and staff dialogs were always counted as open, and it tried to go to a page called "dashboard" that doesn't exist. Fixed in `index.html` (only dialogs really on screen count; goes to `home`). New screens use `window.BURHAN_BACK`: close sheet or popup → Add Product previous step → checkout back to products → Home.
- Owner asked about animation. Agreed: fix faults first, finish the redesign (Stage 3), then one animation pass over the whole app.
- Note: `tools/design-tests/modals2.js` and `motion.js` still look for the old Home buttons and old top menu, so they need updating.

## 15. Stage 3 (15 Dec 2026)

Files: `www/burhan-records.js`, `www/burhan-more.js` and `www/burhan-reports.js`, plus a Stage 3 block in `stage2.src.css`. All of them only read `db` and call the app's own functions.
- **POS Float and Charging overview** (`burhan-records.js`):
  - New overview: balance card (with Funds Held, same id and text as before), a Today card (POS opening → closing steps; Charging income), last 7 days bars, month gains/losses, recent records.
  - The Record button opens **today's existing record** (`editPOSRecord` / `editChargingRecord`), so the morning opening is never overwritten. Home and the bell reminders use the same rule (`BURHAN_RECORDS_V3.openDay`), and "Yesterday's closing missing" opens yesterday's record.
  - Old fault fixed: the record window now closes after a successful save. The earlier fix was lost because `savePOSRecord` was redefined later.
  - Staff who may only add entries keep the old simple card.
- **Records and Reports tabs** (POS, Charging, Credit): crisp cards, compact Edit buttons, number colours by meaning.
- **Money pages:** Money Lent, Credit Given and Expenses use the same tabs, hero, cards and header (icon, title, line). The same header is used on Backup, Storage and Website & cloud. "Not connected" is now a red chip.
- **Number colour rule everywhere:** zero plain; profit, net and income green when up, red when down; costs and spending red; balances and sales totals plain.
- **More page** (`burhan-more.js`): one list in three groups (Businesses, Stock and reports, Settings). Settings were only in the ☰ menu before: Appearance (Day/Night/Auto), Receipt, Account, Staff, Backup, Storage, Website & cloud. Rows follow staff permissions. The ☰ menu still works.
- **Reports** (`burhan-reports.js`): Business Net Result summary card at the top (Sales/POS/Charging). The "Performance breakdown" table is hidden because it repeats "Business activity"; its explanation stays as small print.
- Owner asked if these were real redesigns. Honest answer: POS, Charging and More were rebuilt; the rest were restyled. Owner: "completely rebuilt but make sure u actually make them better". Done in Stage 3b to 3f below.

## 16. Stage 3b to 3f: the full rebuilds (15 Dec 2026)

Each page is a new screen drawn by its own file. Numbers come from the app's own data and maths; every save, delete and check is the app's own function.
- **Money Lent** (`burhan-lending.js`): "People owe you" hero with % paid back, three big actions (Lend, Paid back, Keep money), "Who owes you" with days owing and a progress bar, money you are keeping, where lent money came from, recent. People tab with search and Owing/Others groups (keeps the Funds Held source filter). Sources tab as cards. History grouped by month. Forms are still the app's own (`ML.openLoan` etc.).
- **Credit Given** (`burhan-credit.js`): "Customers owe you" hero, late-payment alert, due-date labels (overdue / due in N days), Customers tab with Owing/Late/Settled/All chips and cards with an inline payment form (Full-amount button, Cash/Transfer/POS chips). The payment still runs the app's own `pay()` through `data-bc-pay` and `bc-amt-<id>` / `bc-method-<id>`. Payments by month. Reports: collection ring, debt age (under 1 month, 1 to 2, over 2), biggest balances, payment methods.
- **Expenses** (`burhan-expenses.js`): month hero with % vs the same days of last month, "Paid from" and "Where the money went" by category, recent. New Add screen: big amount with live "available in POS/Charging/Product" hint, category picture buttons, source buttons with balances, "Use again" chips; Save fills `#expenseForm` and runs `saveExpense()` (all its checks stay). Edit uses `editExpense`, delete keeps the required reason. History by month with source filter and search.
- **Reports** (`burhan-reports.js`, replaced): Day/Week/Month with ‹ › arrows, profit hero with change vs previous period, last-6-periods profit chart, Products / POS / Charging breakdown cards, expenses by category, restocking apart, stock value and credit balances, missing-cost-price warning. All from `BURHAN_ACCOUNTING.period()`. `#reportPeriod` / `#reportDate` are kept in step.
- **Backup, Storage, Website & cloud** (`burhan-settings.js`): the app's own parts are moved, whole and with their ids, into clearer cards. Backup: Cloud backup first, one "Copy on this phone" card (Download, choose file, Restore), numbered steps for moving phones; long text folded. The duplicate "Restore backup" panel is hidden (same job as "Restore from this device"). Storage: clear names and icons, the cloud meter sits with Cloud backups, notes folded. Website: short status card (store + sync), the Online Hub next, setup details folded. A stray "\n" text on Storage removed.
- Checks: contrast day/night owner and staff 0; views no errors; Funds Held shows; the 4 check scripts pass. Payment, expense add/edit/delete, over-balance refusal and restore wiring tested in the simulator.
- Not rebuilt: the lending pop-up forms (loan, repayment, keep money, person detail). They work and look tidy; they can be redone in the animation/polish pass.
- Next: APK, owner feedback, then the animation pass.

## 17. Stage 3g–3h: Reports v4 and settings rebuild (done)

- **Reports v4** (`www/burhan-reports.js`): five tabs — Overview, Sales, POS & Charging, Expenses, Profit. Day/Week/Month with arrows, % change against the period before, bar/line/donut charts with tap tooltips, palette checked for colour blindness.
- **Bottom bar:** owner sees Home, Stock, Sell, Money, Reports. Staff keep More (staff cannot open Reports). Money page Reports card removed; Home quick action "Reports" became "Add expense".
- **☰ menu** (`www/burhan-menu.js`): rebuilt as a short Settings panel — account card, Day/Night/Auto, Business (Business & receipt, Online orders, Staff, Categories), Records and data (Activity history, Backup, Storage, Website & cloud), Sign out. Staff see account, appearance, Activity history and Sign out.
- **Business & receipt page** (`#bzBiz`): live receipt preview that updates while typing. Saving goes through the app's own receipt-settings save (same storage key, same rules).
- **Online orders page** (`#bzOrders`): waiting orders from the online store, sign-in state, "Check again", and a link to the full order manager in Website & cloud.
- **Staff window:** when the staff list is not loaded, it now explains why and offers Sign in, instead of looking empty.
- Deferred to the polish/animation stage: Money Lent pop-up forms.

## 18. Owner fixes after APK 380 (15 Dec 2026)

- Home Products icon now uses the same sneaker shape as the rest of the app (glossy).
- **Online orders** moved out of the ☰ menu onto Home (its own card with a count). The Orders page links to "Online store & cloud settings"; Website & cloud is no longer in the ☰ menu.
- **Sell:** pages slide between Pick and Checkout; product sheet fades/slides in, photos swipe left/right with dots, pull the sheet down to close, animated close; cart bar bumps when an item is added; bottom bar hidden in Checkout, pay bar sits at the bottom and hides while typing; cart pictures use the product's current photo (icon if it fails); per-item discount is a small chip; confirm window restyled.
- **Bug fixed:** "Amount received" kept an old total (e.g. ₦71,000 after the cart dropped to ₦16,000, showing wrong change). It now always follows the total until the owner types their own amount.
- **WhatsApp** on the success screen with no customer number: asks for the number there (or "Pick contact" in WhatsApp) instead of an error.
- **Thousand separators everywhere** (`www/burhan-numbers.js`): every number box gets the app's existing `number-format` typing formatter, and numbers the app fills in are shown with commas. All readers strip commas (checked). Fixed the two places that read without stripping (POS opening in the live calculation, product qty).

### Ideas status (section 6)
Done: 1, 2, 3, 4, 5, 6, 14, 16, 24, plus best sellers (part of 11). Everything else in section 6 and "Other approved requests" is Stage 4 (new functions) and Stage 5 (receipts), not started. Polish stage still owes: Money Lent pop-up forms, custom date picker.

## 18. Polish and Stage 4 ideas, round 1 (15 Dec 2026, no APK yet; owner asked for no build on small changes)

- Sell polish: slides between steps, swipe photos with dots, pull to close, amount received follows the total, checkout hides the bottom bar, keyboard-aware pay bar, WhatsApp number on the success screen, commas in every money box (`www/burhan-numbers.js`).
- Home: product icon matches the app's shoe; Online orders card (Orders and Website & cloud removed from the ☰ menu; store settings reached from the Orders page).
- **Calendar picker** for every date box (`www/burhan-date.js`): real input kept hidden with its id/value/events; button shows "Today · Tue, 15 Dec 2026"; sheet with month swipe, month/year picker, Today/Yesterday, Clear when not required.
- **Money Lent forms** (`www/burhan-lendforms.js`): bottom sheets, big amount first, quick chips (+5k…, Full/Half for repayment), single source row follows the amount, coloured check line, Call button on a person.
- **Monthly target** on Home (idea 17): kept on the phone; pace marker; set/remove sheet.
- **Missed-day reminders** (idea 9) in the bell only, never pop-ups: yesterday's POS closing, yesterday's charging (only if charging was recorded in the past week).
- **Stock tools** (`www/burhan-stocktools.js`): size × colour grid (idea 10), What to buy with WhatsApp list (idea 12), slow movers 60 days (idea 11).
- **Close the day** (idea 7, `www/burhan-closeday.js`): POS closing (one total or cash + account), charging income, result and WhatsApp summary. Saves through savePOSRecord / saveChargingRecord. Evening card on Home after 4 pm while open; bell row after 6 pm.
- Owner rule: reminders must not be annoying — bell only, no pop-ups, no repeats.

## 19. Stage 4 ideas, round 2 (15 Dec 2026, no APK yet)

- **One search** (idea 22, `www/burhan-search.js`): header button; pages, products, customers, sales/receipts, Money Lent people, expenses; recent searches; staff permissions respected.
- **Customer book** (idea 13): built from sales (grouped by phone, else name); stats, favourite items, Call, WhatsApp "new arrivals", Credit link, purchases. In the ☰ menu and search.
- **Weekly health check** (idea 20, `www/burhan-health.js`): stock, prices, POS/charging gaps, big POS losses, credit, sales with missing cost, large expenses, old loans. Score ring. Bell note on Mondays only, owner only.
- **Stock count** (idea 27, `www/burhan-stockcount.js`): count per product or size/colour, progress kept on the phone, review differences (value at cost), apply through the app's own Adjust stock form with reason "Stock count correction" so stock history records each change. Button on the Stock page; in search.
- **Supplier book** (idea 13, `www/burhan-suppliers.js`, owner only): suppliers from the supplier list and product supplier names; spending on restocks (30 days / all time), stock value, items to reorder with a WhatsApp order, items and recent restocks. Optional phone and note saved on the supplier record (local + backups, as suppliers already are).
- **Change log / before-after** (idea 26, `www/burhan-changelog.js`, owner only): watches save(); for products, sales, expenses, POS and charging days it records old → new value, who and when, and deletes. Only saves that follow a tap or key press are logged, so cloud sync updates are not counted as edits. Stock quantity and credit payments are not logged here (stock history and Credit already record them). Kept on this phone only (last 600).
- **Undo (23) and month lock (25)** wait for the owner: both touch records that sync to the cloud, so a safe version needs agreement first.

## 20. Owner test of APK 383 → fixes and new pages (16 Dec 2026)

- **Back button** (`www/android-shell.js`): it now asks the redesign layers first (`BURHAN_BACK`: sheets, calendar, Sell steps, photo viewer, staff window…), treats every `.view` page as a route (Sell, Money, Online store, Orders, Activity…), returns to the Product tab you were on (e.g. the Stock list), and only offers to close the app on Home.
- **Change log**: saves of the same record within 20 seconds fold into one entry; size/colour order no longer counts as a change.
- **Health check**: each problem lists the exact products, days, sales, expenses or people; tapping one opens it.
- **Money Lent history**: tap a record to see it in full (sources, repayments, still owed, note, person).
- **Repayment**: Full / Half show as soon as a person is chosen, with a hint before that.
- **Stock count**: tap a photo to view it; "Start again" uses the app's own styled confirm window.
- **Customers and Suppliers** also on the Money page (People).
- **Sell**: cart bar fixed at the bottom of the screen (it was stuck at the end of the list), − / + on product cards, press feedback on every button.
- **Online store page** (`www/burhan-store.js`, Home card "Online store"): Website, Catalogue sync and Cloud backup cards that open like the owner's picture. Status is worked out from the real connection (internet, sign-in, store load, sync state, latest cloud backup), replacing the old fixed "Not connected" text. Rows open Orders, products online, website settings, Sync now, sync details, Back up now, backup history.
- **Orders page**: All / Pending / Confirmed / Completed (/ Rejected), search, product photo, date, total and status pill; tapping opens the app's own order window (confirm, payment, reject). `BURHAN_ONLINE_STORE` now also exposes `state`, `showOrderDetails`, `orderAction` (read only + existing actions).
- **Activity history page** (`www/burhan-activity.js`): type filter, date range, count tiles, search, coloured rows that open the receipt / expense / day / person / product. Taken out of the ☰ data group; opened from Home "Recent activity → See all", search, and staff window.
- **Staff accounts** (`www/burhan-staff.js`): same cloud actions, new look — Invite staff card that opens, staff cards with initials and Active / Switched off, permissions as switches.

## 21. Owner test of APK 384 → HANDOFF to a new session (16 Dec 2026)

APK 384 = commit c4b3973. Nothing below is done yet. Do these first, test in the simulator after each, then build ONE APK and give the owner a short test list.

Owner's screenshots: `docs/design/feedback-apk384/`. Owner's ChatGPT reference designs (Website & Cloud, Orders, Activity History, **Money Overview**, Expenses, Staff Accounts) plus their phone screenshots from APK 383: `docs/design/refs-apk383/ref-1..11` (look at them to find which is which).

### A. Fixes the owner asked for after APK 384
1. **Back button still wrong** (owner's video): one press must undo ONE step (close the top sheet/tab/page), never close several pages and never jump to the exit dialog. Test every page, every sheet (Money Lent person page, repayment form, funds-held collection, customer sheet, stock count, sale steps, orders detail, calendar). Code: `www/android-shell.js` `navigateBack` → `closeTopmostOverlay()` → `window.BURHAN_BACK` (appBack in `www/burhan-home.js`). Likely cause: sheets that are not in appBack/closeTopmostOverlay fall through to route history. **Seen in the owner's video** (`docs/design/feedback-apk384/5-back-button-video-frames.jpg`, 2 s per frame): back from the old **Add Charging Record** window, from the **Activity history** page, and from the **Business & receipt** page all jumped straight to the "Leaving your workspace?" exit dialog. So: legacy modals (charging/POS add-record windows and other old `.modal` windows) and the newer custom pages (bzActivity, receipt page, probably bzStore/bzOrderList/bzCust when opened from search or menu) are not being closed/returned from. Test on these first. Make one ordered stack: every sheet/page that opens registers itself, back pops the top one.
2. **Money Lent sheets open under the app header** (screens 1–2): person page and Record repayment show their title cut off behind the fixed header (z 10010). Sheets must sit above the header or start below it, fully visible.
3. **Repayment Full/Half**: only "Full" shows; add **Half**, and make chips work in every repayment entry point (person page "Record repayment", Money Lent main button). Funds-held collection has "Everything held" – fine. Code: `www/burhan-lendforms.js` repayChips.
4. **Customers page redesign with tabs**: All · Owing you · Regulars (loyal). Regulars = automatic (e.g. ≥3 visits or top spenders in 90 days) + manual star/unstar by owner (store the manual list locally). Code: customer book in `www/burhan-search.js`/customers layer (`#bzCust`).
5. **Activity history**: owner did NOT want a separate page. Replace Home's "Recent activity" with the activity history itself (inline list with filters/search, tap opens details). Remove the separate `bzActivity` route or keep it only as the "See all" of the same component. Code: `www/burhan-activity.js`, `www/burhan-home.js`.
6. **Money page redesign** to match the owner's **Money Overview** reference image (in refs-apk383). Real rebuild of `bzMoney` (in `www/burhan-home.js`), not a recolour.
7. **Health check drill-down**: tapping an issue must open a filtered list showing ONLY the records with that issue (e.g. the 2 products with the same name, the sales with missing cost), each tappable to open/fix. Not the whole stock list. Code: `www/burhan-health.js` (items already carry `[label, openFn]` lists – show them in a sheet).
8. **Staff activity button does nothing**: it must open the activity history filtered to that staff member; tapping a row opens details. Code: `www/burhan-staff.js` + `burhan-activity.js` (needs a `by`/staff filter).
9. **Orders: Confirm → Complete flow**: owner can confirm but cannot complete. Add "Mark completed" (and maybe "Ready"/"Delivered") on confirmed orders so the Hub's **Track my order** shows the right status. Check the Hub's tracking statuses in the hub code and the `online_orders` table status values (Supabase project sfpaxlsarbnemzpzwylt only) before writing. Code: online store module in `www/index.html` (~8050–8555, `orderAction`, `showOrderDetails`) and `www/burhan-store.js`.

### B. Then: polish + animation round (owner wants this before going live)
- Smooth page/sheet transitions everywhere, tap feedback on every button, number count-up, sale success celebration, skeleton loading. Respect `prefers-reduced-motion`. Keep it light (old phones).
- Remaining design gaps: Expenses vs the owner's Expenses reference; any page still in old style.

### C. Remaining Stage 4 features (after A and B, ask owner the order)
Staff daily report · owner approval for staff edits (+ month lock on staff phones) · push notifications (FCM, free) · product bank account · Moniepoint/OPay-style receipts · backup slimming · Hub orders in one tap with WhatsApp to customer.

### D. How to work (unchanged rules)
- Owner is non-technical, Android only, uses text-to-speech: short simple sentences, no jargon. No APK on every small change – build only after a batch, or when asked.
- Never remove/hide working functions without telling the owner. No offline sales. Unavailable stock never passes checkout. Supabase: only "BURHAN testing" (sfpaxlsarbnemzpzwylt); never touch pfczgroysskauzdttusw. Hub not live on Cloudflare until owner says. No secrets in chat. No model names in commits. Push only to the session's branch; no PR unless asked.
- Never commit `www/android-shell.bundle.js` (add it to `.git/info/exclude`).
- CSS: edit `tools/design-tests/stage2.src.css`, then `python3 tools/design-tests/build-stage2-css.py tools/design-tests/stage2.src.css www/burhan-stage2.css`. `@P` = high-specificity prefix, `!important` added automatically.
- Simulator: `tools/design-tests/sim/shot.js <abs index.html> out.png night|day owner|staff "js||WAIT||js" [full]` (Playwright, 390×844; seeds `seedml/seedcr/seedex/seedrec.js` paste into the js arg). Back-button test: bundle `www/android-shell.js` with esbuild using `tools/design-tests/sim/stubs.js` (stub `@capacitor/*`; `App.addListener` saves `window.__nativeBack`), run with `shotua.js` and an Android WebView UA, call `window.__nativeBack()`.
- Before any APK: `node tools/design-tests/contrast.js <index.html> night` and `day`, `contrast-staff.js`, `views.js`, all `node scripts/check-*.mjs`, and the python source-check block from `.github/workflows/build-android.yml`. Build: `gh api -X POST repos/abuhaseenat/BURHAN-Android-App-/actions/workflows/build-android.yml/dispatches -f ref=<branch>`; the APK appears as release `apk-build-N` → link `.../releases/download/apk-build-N/BURHAN_Business_Store_Update.apk`.

## 22. Section 21 A + B done (16 Dec 2026, one APK built after)

### A. Fixes
1. **Back button, one step per press everywhere.** Cause of the jump to the exit dialog: the old handler in `index.html` and the Android shell both ran on one press. Old handler now hands off to the shell; the shell ignores a second press within 220 ms. `closeTopmostOverlay` also finds any full-screen window by hit-testing the middle of the screen, then closes it with its own close/cancel button, `BURHAN_BACK`, backdrop click or Escape. Tabs are remembered: any tab bar (`[class*="-tabs"]`, `[role=tablist]`) pushes a step, so Back goes to the previous tab before leaving the page. Money Lent windows keep their own stack (`BURHAN_ML_BACK`, repayment → person page → list). Activity/staff jumps remember the page they came from (`BURHAN_NAV_REMEMBER`). Simulator: `tools/design-tests/sim/back.js <index.html> <scenario.js>`.
2. Money Lent / Sell / done / date sheets now sit above the header (z-index 10020+).
3. Repayment chips: Full and Half (Half shows when ₦2 or more is due).
4. Customers sheet: tabs All · Owing you · Regulars, summary card, star button on a customer (stored on the phone, `burhan_regulars_v1`). Auto regulars = 3+ visits in 90 days or top-5 spenders.
5. Activity history now lives on Home (`#bzAct`, chips, date, search, "Saved by" filter). Old Home activity panel and the separate Activity page are replaced (owner told).
6. Money page rebuilt as Money Overview: 3 tiles, tabs Loans / Funds held / Credit, people rows, ⋯ action sheet (repay, collect, new loan, open, call), More money, People.
7. Health check cards open a list of only the affected records; each opens the record and comes back to the list.
8. Staff page: "Staff activity" and "What <name> recorded" open Home activity filtered to that person.
9. Orders: Waiting → **Accept** (status `confirmed`) → **Mark completed · take payment**. Waiting orders also have "Customer is here · complete now". Reject / Cancel kept. No database change (status column has no check; RLS allows the update).

### B. Polish
`www/burhan-polish.js` (new): page enter (forward/back direction), sheets fade out on close, number count-up, confetti on sale done, skeleton rows while orders load; all off with reduced motion. Expenses hero: Last month / This year / Today + restock line. Categories page has the shared icon header. Stage2 CSS builder fixed (comments before `@keyframes` no longer add `!important`).

## 23. Online store round (16 Dec 2026, no APK yet – owner asked to wait)

Owner's refs: `docs/design/refs-store/` (1 old Website & cloud page, 2 Store page, 3 Products online ref, 4 Backup history dropdown ref).
- **Products online** (`bzProdOnline`, `www/burhan-store2.js`): All / Published / Unpublished, search, photo rows, on/off switch, ⋮ sheet (online price & description = the old dialog, publish/hide). Publishing without an online price opens the price dialog. New helper `BURHAN_ONLINE_STORE.setOnlineVisible` (same rule as the old dialog, also saves the phone copy).
- **Website settings** now lives in the old `websiteCloud` route (so old links and the signed-out landing still work). Owner: brand card, numbers, Store details form (`saveStoreSettings`, same table/fields as before), Website tools (products, orders, "See what customers see", send products to website = old Sync local inventory, refresh), Account (sync details, staff, backup, sign out), "About the test website". Staff: account + sync. Signed out: a proper sign-in landing page. Old panels stay in the DOM, hidden (`#websiteCloud.bzw-on>:not(.bzw)`).
- **Sync details** (`bzSync`): status, waiting / last sync / need-your-choice, Sync now, Check first (old Review & Sync button), conflict cards (Keep this phone / Use cloud version → `BURHAN_RECORD_SYNC.resolveConflict`), held sales, what syncs. The sync status, button and conflict panel are hidden inside the sign-in window.
- **Sign-in window** tidied: one status pill, short line, "Email address", "Your account" title when signed in, Sync details / Website links, red Sign out.
- **Bug fixed**: wrong password closed the sign-in window (it closed on any status containing "signed in", including "Not signed in"). Now it closes only on "verified", shows "Wrong email or password. Check them and try again." and puts the cursor back in the password box.
- Menu shows **Sign in** at the bottom when signed out. Store page: Backup history opens a dropdown with the last 3 backups + View all.

## 24. Sign-in on new and used phones + Settings Back (16 Dec 2026, no APK yet)

- **Sign in first**: signed out, the app shows the sign-in page and opens the sign-in window by itself (`www/burhan-account.js`). Owner or staff comes from the account (business membership); nobody picks a role.
- **Saved logins**: the sign-in fields are now a real `<form>` (`#burhanAuthForm`, name/autocomplete username + current-password, submit button) so Android / Google Password Manager can offer to save and fill. The lock screen got a hidden username field for the same reason. A native credential plugin was NOT added (can't be tested here); if Google still doesn't offer to save on the owner's phone, that is the next step.
- **Fingerprint offer**: after a verified sign-in, if the phone has a fingerprint and the owner was never asked, a sheet asks "Open BURHAN with your fingerprint?" (Turn on = real fingerprint check, then on; Not now is remembered per account). `offerBiometric` in `www/android-shell.js`.
- **New phone**: no records here → banner "Bringing your records to this phone…" until the first cloud sync (bootstrap) finishes.
- **Used phone**: the phone remembers which business its records belong to (`burhan_device_business_v1`). If another business signs in while those records are still here, sync refuses to run (guard in `record-sync-processor.js` preview + run) and a message offers "Keep a copy, then clear this phone" (shares a JSON copy via `BURHAN_ANDROID_SHARE_FILE`, then removes only `burhan_business_build1*` keys and restarts) or "Sign out". Back cannot close that message. Phones without the mark take the first verified business as theirs.
- **Settings (☰) acts like a page for Back** (owner's video `docs/design/...` not stored): anything opened from Settings – pages (Business & receipt, Categories, Backup, Storage) and windows (Suppliers, Customers, Staff, Health, Change log, Month lock, Account) – returns to Settings on Back; the next Back closes Settings. `menuMarker` in `android-shell.js`, kept apart from the route list because reaching Home clears it. Simulator: all Settings items + full app journeys (sc3–sc13) pass.

## 25. Back button and Health check follow-up (owner videos)

- A double Back press that lands on Home no longer opens "Leaving your workspace?" straight away. A press within 0.7 s of reaching Home is ignored; the next real press asks as normal.
- Edit product opened by code (Health record, record window) is now remembered as a tab step, so Back from Edit returns to the Stock list instead of Home.
- Hidden Health windows (waiting while you look at a record) are ignored by Back.
- The Health problem list stays hidden while you are deeper (e.g. Edit product) and comes back when Back returns you to the page where you opened the record. If you go all the way back to Home, it is dropped.

## 26. Clean-up, new opening, Back tab rule, one Product page (16 Dec 2026, no APK yet)
- Clean-up: logo shrunk (index.html 1.8 → 1.28 MB), unused V4_13_81 html removed (1.7 MB), motion composited, money formatter cached.
- New opening (android-shell.js): gold ring draws, logo glows in, BURHAN letters roll up, then fades into the lock; the lock fades into Home after unlock.
- Back rule (owner): pop-up first, then the tab the page opened on (one press, not every tab), then the page. Stock from the bottom bar starts on Stock. Edit from a list returns to the list.
- Eye (hide amounts): round button above the bottom bar, Home only.
- Product page: one Overview (balance, Add money / Adjust, 7-day sales, month sales/profit, stock, money movements). Product Funds tab and the 4 duplicate buttons removed. "Record a sale" opens the new Sell; the old sale screen remains only for completing website orders. Staff get the new design without money.
- Fixed: staff allowed to sell could not open Sell (permission gate did not know bzSale / bzMoney / bzOrders).
- Full sweep: every page and tab, owner + staff, day + night: no JS errors, nothing wider than the screen, contrast 0 issues.

### Ideas still not built (section 6)
8 nightly summary + push notifications when the app is closed (needs a one-time Firebase setup by the owner) · 19 owner approval for staff edits/cancels · 21 WhatsApp message to the customer when an order is accepted / ready / collected · backup slimming (photos out of backups; daily backup on staff phones) · new receipts (Stage 5) · POS and Charging Records/Reports tabs still in the older look.
- One sale screen: website orders now finish in the new Sell checkout ("Online order", items/prices/customer locked, "Complete online order"). It still saves through completeSale → completeFromSaleCart → complete_public_online_order_sale, so the cloud logic is unchanged. Back or "Remove order from cart" asks first, keeps the order pending, and returns to Orders; after completing, the Done screen shows and Orders is behind it. The old sale screen is only used if BURHAN_SALE_CLASSIC is set.

## 27. HANDOFF: the last six ideas, then ONE final APK (16 Dec 2026)

Branch: `claude/sharp-noether-0w2et9`. Last APK built: 387. Everything up to section 26 is
committed and pushed but NOT yet in an APK. The owner said: "We are doing all the five
ideas, and it's 6 u forgot the product acct". Build all six, test each one in the
simulator, then build ONE final APK only after the owner agrees. If it passes our tests
and the owner's phone test, it is the final build.

### The six ideas (suggested order)
1. **Product bank account (idea 15, the owner's biggest wish, see section 4).**
   - Deposit (Personal → Product) and Withdraw (Product → Personal).
   - Transfer between POS, Charging, Product and Personal money. Transfers must NEVER
     count as income or expense.
   - Pay suppliers and restock straight from it.
   - Statement with running balance, by day or month, shareable as PDF.
   - Owner only. Stored on the phone and in backups (like productFinance).
2. **WhatsApp to the customer** when an online order is accepted, ready, or
   collected/delivered (idea 21). Pre-filled wa.me message, owner taps send.
3. **Smaller backups:** take product photos out of backups (they are in the cloud;
   about 5.5 MB → under 1 MB each, 36 backups ≈ 105 MB of the 1 GB). Restore must still
   work for old backups that do contain photos. Run the daily automatic backup on staff
   phones too.
4. **Owner approval** before staff edit or cancel a sale (idea 19). Probably needs a cloud
   table/RPC: use ONLY the "BURHAN testing" Supabase project (sfpaxlsarbnemzpzwylt).
   NEVER touch pfczgroysskauzdttusw.
5. **New receipts** in Moniepoint / OPay style (Stage 5).
6. **Phone notifications when the app is closed + a nightly summary** (idea 8, FCM).
   Needs the owner's one-time free Firebase setup. Guide them step by step in plain words.
   Never ask for keys or tokens in chat: use GitHub secrets only.

Optional, not yet confirmed by the owner: POS and Charging Records/Reports tabs in the
new look.

### What I found for the product account (no code written yet)
- Ledger: `db.productFinance = {openingBalance, movements[]}` in www/index.html (~line 5105).
  `addMovement(amount,type,note,refId)` = `window.BURHAN_addProductMoneyMovement`.
  Existing types: sale_receipt (every paid sale and website order), credit_repayment,
  restock (negative), manual_add, manual_adjust.
- Product balance = `BURHAN_financeBalance('products')` = opening + movements −
  product-source expenses + Money Lent source moves − funds held.
- `BURHAN_financeBalance('charging')` = configured opening + chargingRecords income −
  charging expenses + lending moves − held. `('pos')` = latest POS record closing (or
  opening+added−withdrawn) − later expenses + later lending moves − held.
- Statement rows already exist: `window.BURHAN_productFinanceRows()`.
- Add money / Adjust modal: `window.BURHAN_openProductMoneyModal('add'|'adjust')`.
- New Product page: `#bz3Pr`, built by prHTML() in www/burhan-records.js
  (`window.BURHAN_PRODUCT_OVERVIEW_HTML`). Put the account here: balance hero, buttons
  Deposit · Withdraw · Transfer · Pay supplier, and a Statement page.
- Restock already deducts from the product balance (index.html ~2957, with a
  SPLIT/NEGATIVE prompt when the balance is too low).
- Supplier book (www/burhan-suppliers.js) only shows restock spend; it has no
  "amount owed" yet. "Pay supplier" can be a product movement `supplier_pay` with the
  supplier name, shown on the supplier page too.
- Restore normalises productFinance (index.html ~7325 and ~7917). If you add a new key
  (e.g. `db.potTransfers`), make sure restore and backups keep it.
- Suggested rule for transfers so they never count as income:
  - Product side: productFinance movement `transfer_in` / `transfer_out`.
  - Charging side: a new local list `db.potTransfers`, added into
    `BURHAN_financeBalance('charging')` by wrapping it.
  - POS side: write the amount into that day's POS record as "float added" or
    "withdrawn", so the POS gain formula (closing − opening − added + withdrawn) stays
    right. If the day is already closed, also move the closing. If there is no record
    for today, ask the owner before creating one.
  - Every POS save goes through `window.savePOSRecord` (form fields), so a wrapper can
    apply pending transfers.
  - Explain this choice to the owner.

### Working rules (unchanged)
- Short, plain replies; the owner is non-technical and dictates by voice.
- Never change or hide working functions without telling the owner.
- No offline sales. Unavailable stock never passes checkout.
- The Hub is not live until the owner says so.
- No model names in commits. Never commit www/android-shell.bundle.js,
  tools/design-tests/sim/package-lock.json or tools/design-tests/sim/_*.js.
- Tests: tools/design-tests/sim (shot.js, back.js), tools/design-tests/contrast.js
  (night + day), scripts/check-*.mjs (all 4 must pass). Rebuild CSS with
  build-stage2-css.py after editing stage2.src.css.
- After the six ideas: a final look at the owner's Hub together before it goes live.

## 28. Product account built (idea 1 of section 27, 16 Dec 2026, no APK yet)
Owner agreed (after talking it through): no real bank transfers (needs a paid bank partner); the app records the moves. Built in `www/burhan-bank.js`:
- Product page buttons: **Put money in · Take money out · Move money · Pay supplier**, plus **Statement** and Adjust balance. "Add money" became "Put money in" (owner told); the old Add/Adjust modal still exists (Adjust balance link).
- **Move money** between Product, POS, Charging and Personal. Never income or expense. Product leg = productFinance movement (deposit / withdraw / transfer_in / transfer_out, refId = move id). Charging leg = `db.potTransfers`, added into `BURHAN_financeBalance('charging')` by a wrapper. POS leg = today's POS record `added`/`withdrawn` (+ closing if the day is closed, so gain is unchanged); no record today → asks, then starts one with opening = current POS money. Every move is in `db.potTransfers` (phone + backups; restore keeps unknown keys). Tap a recent move (or its statement row) to cancel it; cancelling reverses all legs.
- **Pay supplier**: movement `supplier_pay` with `supplier`; shown on the supplier page ("Paid from product money", Pay button).
- **New product** (Add product step 4, owner, new non-supplier product with stock and cost): switch "Pay ₦X from product money", on by default → movement `new_stock` (with supplier).
- **Statement** by day / month with opening, money in/out, closing, running balance per row; **Share as PDF** (canvas pages → JPEG → tiny PDF writer, no library). Android: new `BURHAN_ANDROID_SHARE_BINARY` in android-shell.js. Owner said the PDF is optional ("leave the statement inside the app"); it works and was kept.
- CI source check updated: the opening animation fallback is now `setTimeout(finish,4500)` (the check still wanted 6500 and failed before this work).
- Tests: money math for every move type, cancel, closed POS day, no POS record today, PDF (pdfinfo: 2 pages A4), Back closes one sheet, contrast 0 (night/day/staff), 4 check scripts, source check.

## 29. WhatsApp to the customer for website orders (idea 2, no APK yet)
`www/burhan-orderwa.js`: a "Tell the customer" sheet with ready messages (Accepted · Ready for pickup · On the way · Collected · Delivered), editable number and text, Send on WhatsApp (wa.me). It changes no order status (the online_orders statuses stay pending / confirmed / completed / rejected).
- Opens by itself right after **Accept** (index.html orderAction, accept branch).
- Order details window: "WhatsApp the customer" buttons (confirmed: Ready for pickup, On the way, Accepted; completed: Collected, Delivered).
- Done screen of a completed website order: "Tell customer: collected or delivered".
- Back closes the sheet first (BURHAN_ORDER_WA_BACK at the top of appBack). Sheet z-index above the order window (10090).
- Owner asked to fix the done screen: "Tell customer" is now a full-width green outline button with space before New sale.

## 30. Smaller cloud backups (idea 3, no APK yet)
- Cloud backups (`makePayload` in the cloud-backup block of index.html) leave out a product's photos when the phone has finished its first cloud sync for this business and that product has nothing waiting to upload. Photos still waiting stay inside. The phone's own records are not changed. Payload gets `photosInCloud: <count>`. Test: 3.0 MB → 0.6 MB.
- Local file backups (download / safety copy) are unchanged and still hold every photo.
- Restore (cloud and file): after saving, re-reads photos from the phone's photo store (`burhanHydrateProductPhotos`), then `BURHAN_RECORD_SYNC.restorePhotos()` fetches the photos of any product still without photos from the cloud products table. Old backups with photos restore as before.
- **Daily backup on staff phones: NOT done.** The cloud lets only the owner write backups (RLS on business_backups and the backups bucket), and a staff phone does not hold the owner-only records (Money Lent, product money, funds held, suppliers), so a staff backup would not protect them, and restoring it would wipe them. Owner told.

## 31. Staff changes to check (idea 4 / idea 19, no APK yet)
Owner chose: staff edits and cancels happen at once; the owner gets a notice and can undo. `www/burhan-staffwatch.js`:
- Staff phone: `cancelSale` wrapper stamps `cancelledAt / cancelledBy / cancelledByRole / cancelledByUserId` on the sale.
- Owner phone: snapshot of sales (cancel flag + items), expenses, POS days and charging days (localStorage `burhan_staffwatch_snap_v1`), compared after every save(). Changes from the owner's own taps (input within 6 s) are ignored. Listed (`burhan_staffwatch_v1`): a staff edit of an existing record (performedByRole staff, before → after per field), a record deleted on another phone, a sale cancelled on another phone. More than 15 in one go = a cloud reload, not listed.
- Home card "Staff changes to check · n" → sheet with before → after, OK / Undo / All OK, plus a "Checked" list. Undo: edit → old values back; delete → record back as a new copy; cancel → sale active again and stock taken out again (refused with a message if the stock is not there).
- Note: the old cancelSale only allows cancelling sales with nothing paid and no balance; unchanged.

## 32. New receipts, bank-app style (idea 5 / Stage 5, no APK yet)
`www/burhan-receipt.js` replaces only the LOOK of `showReceiptModal` (full-screen "Transaction receipt": white paper with zig-zag edge, logo, big amount, Successful / Part paid / On credit / Cancelled pill, details, items, summary, Total in gold, footer + contacts from Receipt settings, buttons Share receipt + WhatsApp) and of `makeReceiptImage` (1080 px picture in the same style). Share functions, WhatsApp handoff and Receipt settings are unchanged. Old look: `window.BURHAN_RECEIPT_CLASSIC=true`. CSS class prefix `bzrc-` (`bzr-` was already used).

## 33. Phone reminders (built)
- File: `www/burhan-notify.js`; phone side `BURHAN_NOTIFY_SCHEDULE` in `www/android-shell.js` (plugin `@capacitor/local-notifications`, ids 7000–7099, channel `burhan-daily`).
- 7:30 PM "Close the day" if POS closing / charging income is still open (owner, and staff who can write POS or charging).
- 9:00 PM owner summary: today's gain with POS, Charging, Products, Expenses.
- 9:00 AM next day: owner reminder if the day's POS closing or charging income is still missing.
- Re-planned after every save, so a record saved later removes the reminder. No cloud, no cost.
- On/off: Settings (☰) → Reminders → Phone reminders.
- Not done: cloud push (new website order while the app is closed). Needs the owner's free Firebase project and a server key in GitHub secrets.

## 34. Hub final checks and going live (16 Dec 2026)
- Checked on phone (360, 390, 412 wide) and computer (1280): home, product page, options, cart, checkout, review, success, Track my order.
- Fixed: footer made the page scroll sideways on phones; the order is checked again (address) right before sending; status "accepted" also shows as Accepted; "Ask store" button styled.
- Live deploy: `.github/workflows/deploy-hub.yml` publishes `hub-site/` to Cloudflare Pages project `burhan-style-hub` (https://burhan-style-hub.pages.dev). Runs on push of hub-site to this branch or main.
- Needs owner-added GitHub secrets `CLOUDFLARE_API_TOKEN` (Pages: Edit) and `CLOUDFLARE_ACCOUNT_ID`. Then re-run the job.
- **LIVE (16 Dec 2026):** the owner uploaded `BURHAN_Style_Hub_site.zip` (hub-site/index.html + _headers) by hand in Cloudflare Pages (Direct Upload). Address: https://burhan-style-hub.pages.dev
- Updates for now: send the owner a new zip to upload the same way (Workers & Pages → burhan-style-hub → Create deployment). The deploy-hub.yml job stays ready; it works once the two Cloudflare secrets are added.
- Note: the live Hub uses the BURHAN testing Supabase project (sfpaxlsarbnemzpzwylt).

## 35. Going live: clean the test project (owner's decision, 16 Dec 2026)
- No move to another Supabase project. The owner keeps using "BURHAN testing" (sfpaxlsarbnemzpzwylt) as the real shop, starting fresh (no old real data).
- Trigger: the owner says "clean the project". Before deleting: list everything, ask (1) keep or remove test staff accounts, (2) are Hub shop name / WhatsApp / delivery info right; wait for OK.
- Delete: all business records (products, categories, sales, debts, expenses, pos/charging records, activity history, sync change feed/queues), online orders + items, product photos and backups in storage, reset online order numbering to start at 1.
- Keep: owner auth user + business row + membership, online_store_settings, schema, RLS, functions, edge functions, buckets.
- Phones (owner + staff) must Clear data at the same time, or old test records upload again.
- Still never touch pfczgroysskauzdttusw.

## 36. Flicker and opening fixes (16 Dec 2026)
- Edge light (bzSpin): only cards on screen spin it (`.bz-lit`, set by an IntersectionObserver in burhan-motion.js); beam layer 200% instead of 280%. Money lists: the light runs round the whole `.bzm-list` box, not each see-through row (that showed as big gold wedges).
- Home numbers: count-up waits until the lock screen and its fade-out are gone (+250 ms), so the count is seen.
- Opening: the real logo (`www/burhan-logo-reveal.webp`) is in the first frame (prelude script is now the first thing in <head>); no placeholder "B". The motion starts only after the page has loaded (max 2.5 s wait): coin spin, ring draw + comet, pulse, sheen, slow light rays, name, sub, line, tagline. The layer fades out (it used to vanish in one frame).
- Build: the launch screen background is dark navy (#061D2B) instead of white.

## 37. Name setting (16 Dec 2026)
- Settings (☰) → "Your name" (under the account card). Saves `display_name` in the Supabase auth user metadata (`auth.updateUser`), updates `BURHAN_ACCESS.displayName` and Home at once. Works for owner and staff. In APK 393.

## 38. HANDOFF to the next session (16 Dec 2026, end of day)
**Start here.** Branch `claude/sharp-noether-0w2et9` (all work pushed; no PR). Read sections 1 (owner rules), 27–37.

**Where things stand**
- All six ideas of section 27 are built and in the APK: product account (28), WhatsApp to customer (29), smaller backups (30, with cloud photo check), staff changes (31), new receipts (32), phone reminders (33).
- Latest APK: **build 393** (release `apk-build-393`). Contains everything above + flicker/opening fixes (36) + name setting (37). Verified: APK files equal commit 63676a4; dark launch screen applied.
- Hub is **live** at https://burhan-style-hub.pages.dev (owner uploaded a zip by hand in Cloudflare Pages, Direct Upload, project `burhan-style-hub`). The live copy = `hub-site/` at commit 3eab635 (index.html + og-image.jpg + apple-touch-icon.png + _headers). WhatsApp preview with logo works (owner's own phone caches the old empty preview for the bare link; `?v=3` works).
- Hub updates: build a new zip from `hub-site/` (+ `_headers`, see deploy-hub.yml) and send it to the owner; they upload it in Workers & Pages → burhan-style-hub → Create deployment. `deploy-hub.yml` is ready but needs secrets `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` (owner did not add them; it skips quietly without them).

**Waiting on the owner**
1. Feedback on APK 393: opening animation, flicker (Home/Stock/Money), Money list edge light, Home count-up after unlock, "Your name".
2. When testing is finished the owner says **"clean the project"** → follow section 35 exactly (list everything, ask the two questions, wait for OK, then delete; phones must Clear data at the same time; reset Hub order numbers to 1).
3. Later: cloud push (Firebase FCM) for new website orders while the app is closed — needs the owner's free Firebase project; never ask for keys in chat.

**Build / test notes**
- Start an APK: `gh api -X POST repos/abuhaseenat/BURHAN-Android-App-/actions/workflows/build-android.yml/dispatches -f ref=claude/sharp-noether-0w2et9`. Release `apk-build-N` (keeps 5 newest by number; tag is created on the default branch – see the workflow comment). Artifact storage quota is full, so only the release has the APK.
- To send the APK to the owner: download the release asset with `gh api -H "Accept: application/octet-stream" repos/.../releases/assets/<id>`, copy it into the repo folder as `BURHAN_Business_Store_N.apk` (ignored by git via .git/info/exclude) and send it as a file.
- Checks before any APK: contrast.js night/day, contrast-staff.js, views.js, all `scripts/check-*.mjs`, and the python source-check block in build-android.yml.
- Simulator: Playwright on `www/index.html` with seeds in `tools/design-tests/sim/` (seedrec.js, seedml.js). Android opening test: bundle `www/android-shell.js` with esbuild, aliasing every `@capacitor/*` and `@aparajita/*` import to `tools/design-tests/sim/stubs.js`, and load the page with an Android WebView user agent.
- The Supabase project in use is "BURHAN testing" (sfpaxlsarbnemzpzwylt) — it becomes the real shop after cleaning. NEVER touch pfczgroysskauzdttusw.

## 39. Owner test of APK 393 → smoother motion and a new opening hand-off (16 Dec 2026, no APK yet)
Owner (video): "Better, but do more professional work." Money Lent edge light: keep as it is ("don't waste time there; the opening matters more").
- **Page change flicker:** pages and cards no longer start invisible. Page: from 55% to full with a small slide (0.22 s). Cards: from 50% with an 8 px lift, short stagger (max 6 × 28 ms). A tab inside a page no longer re-animates the whole page, only new cards (`enter(view,tabOnly)` in burhan-motion.js).
- **Home numbers:** the rolling digits showed gaps ("₦ , 0"). Replaced by a smooth count (ease-out, fixed-width digits) from the old amount to the new one; every frame is a real amount. Roll CSS removed.
- **Opening wait:** while the big page loads, the logo settles in and a soft gold light breathes behind it (index.html prelude, `.bzv-wait`, compositor-only). The shell keeps that element so it does not restart.
- **Opening end (hand-off):** the gold logo glides and shrinks into its place on the lock screen (or the Home header logo when there is no lock) while words, rays and background fade (`revealHandoff` in android-shell.js; `filter:opacity` so running animations fade too). Falls back to the old fade.
- Tests: slowed-CPU Android simulator films (opening with a fake signed-in session, page switches), contrast night/day/staff 0, views, 4 check scripts, workflow source check.

## 40. Opening at a fixed rhythm + lighter page motion (16 Dec 2026, APK 394)
Owner: "make the opening run exactly like the short video, and improve smoothness again, then build."
- **Opening rhythm:** the motion now starts 1 s after the first frame (`window.__bzvT0` set by the index.html prelude), not when the page has finished loading. The page keeps loading under it (moving parts are transform/opacity). Before the hand-off the reveal holds its last frame until DOMContentLoaded (max 6 s). "BUSINESS STORE" now eases with transform (was letter-spacing). Same timing on a 6× slowed CPU as in the preview film: motion at 1.0 s, lock screen at ~4.4 s. `scripts/check-android-startup.mjs` updated to this rule.
- **Page motion:** page and card entry now use Web Animations (`el.animate`) instead of class toggles with forced restyles. Page: 75% → full + 14 px slide; cards: 70% → full + 8 px lift. Old `.bz-enter` / `.bz-in` CSS removed. One `enter` per view per change.
- Measured at 4× slowed CPU, tap → first frame: Home 350–670 ms → ~220–250 ms; Stock ~300 ms; Money ~150 ms.

## 41. Owner test of APK 394 → flicker, opening on its own clock, logo launch screen, Back on tab pages (16 Dec 2026, APK 395)
Owner video: "still flickers a lot from opening to inside; it used to be smoother." Asked if storage causes it: no (records ≈ 12 KB). Causes found:
- **Inside the app:** every page open re-counted its big amount (value → ₦0 → count up, e.g. POS ₦86,455 → ₦0 → ₦12,526 → …) and every card faded in again. Now: no count-up on page or tab open (`burhan-motion.js` countUp removed; `burhan-polish.js` only counts on the sale Done screen). Home still counts after unlock and when an amount really changes. Pages slide in gently (80% → full, 12 px) with cards already in place; per-card stagger removed. Owner told.
- **Opening logo still for 3 s (APK 394):** the timer could not fire while the phone was busy loading. The whole opening (CSS + markup) now lives in the first lines of index.html (`#burhanRevealCss`, prelude script) with class `bzv-go` from the first frame; every delay includes the 1 s pause, so it runs on the animation clock. The ring now draws with two composited half-arcs (`.bzv-ring .h`, transform only) instead of an SVG stroke. The shell only waits for the tagline (if already finished, it goes on) and does the hand-off.
- **Black/empty gap before the opening:** after Android's launch screen the window was plain black/white until the page drew. Build step "Launch screen with the BURHAN logo": window background `burhan_launch_bg` (navy radial + 160 dp logo in the middle) for the launch theme and the app theme; Android 12+ splash icon = same logo (`burhan_splash_icon`, inset 64 dp). `capacitor.config.json`: `backgroundColor #00000000` (WebView see-through until it draws) and SplashScreen `launchAutoHide: true`. The opening's first frame starts the logo in the middle and lifts it to its place (`bzvPreIn`, translateY 12vh). Native part can only be checked on the owner's phone.
- **Back on Credit / POS / Charging:** one press returns to the first tab (Overview), the next leaves the page (shell `navigateBack`, shared `.lux-tabs [data-lux-tab]`). Money Lent and Product unchanged.
- Checks updated: `scripts/check-android-startup.mjs` and the workflow source check now check the first-frame opening.

## 42. HANDOFF to the next session (17 Dec 2026)
**Start here.** Branch `claude/sharp-noether-0w2et9` (all pushed; no PR). Read sections 1 (owner rules), 27–41. Talk in short, simple sentences. Wait for the owner's feedback on APK 395 before changing anything.

**Where things stand**
- Latest APK: **build 395** (release `apk-build-395`, commit a04f8f3). Verified: APK index.html = repo; capacitor config has `backgroundColor #00000000` and `launchAutoHide: true`; launch resources `burhan_launch_bg` / `burhan_splash_icon` are in the APK.
- APK 395 contains sections 39–41: calm pages (no count-up / card fade on page open), opening on its own clock from the first lines of index.html, composited ring, logo lifts from the middle, glide into the lock screen, logo launch screen (native, untested on a phone), Back to Overview first on Credit / POS / Charging.
- Hub is live at https://burhan-style-hub.pages.dev (unchanged this session).

**Waiting on the owner**
1. Phone test of APK 395: a video from tapping the app icon to inside the app. Check: (a) the start shows the BURHAN logo on navy, no black or white gap; (b) the logo moves after about 1 s; (c) ring draws smoothly, glide into the lock screen; (d) pages no longer flicker; (e) Back on Credit / POS / Charging.
   - If the native launch screen looks wrong (logo size or place, or a white/black gap), the parts are: workflow step "Launch screen with the BURHAN logo" in `.github/workflows/build-android.yml`, `capacitor.config.json` (backgroundColor, launchAutoHide), and `bzvPreIn` (translateY 12vh) in the `#burhanRevealCss` block at the top of `www/index.html`.
   - The black screen before Home after fingerprint is Android's own fingerprint window (not ours).
2. Owner's question "is it storage?": answered no (records ≈ 12 KB). Proposed later (owner has not agreed yet): slim the old code in `www/index.html` (1.3 MB) so the app starts faster. Talk first; it is a big job.
3. Still open from section 38: "clean the project" (section 35) when testing is finished; cloud push (Firebase) later.

**Test tools made this session** (in the session scratchpad, not in the repo; easy to rebuild): Playwright films with a slowed CPU (`Emulation.setCPUThrottlingRate`), a fake signed-in Supabase client injected through the jsdelivr route so the lock screen appears in the simulator, frame strips with ffmpeg (`fps=…,tile=…`), tap-to-first-frame timing and Chrome traces. Bundle the shell for the simulator with esbuild, aliasing every `@capacitor/*` and `@aparajita/*` import to `tools/design-tests/sim/stubs.js` (see section 38). Never commit `www/android-shell.bundle.js`, `tools/design-tests/sim/package-lock.json`, APK files or preview videos.

## 43. Owner test of APK 395 → big fix round (17–18 Dec 2026, APK 396)
Owner: opening is good now ("can be better"). Fixed in this round:
- **Calendar** opened under the Add POS / Charging record window: `#bzDate` z-index 12100 (record modal is 12050).
- **Sign-in page slid sideways** (lock `:after` wave is wider than the screen): lock layer `overflow-x:hidden; touch-action:pan-y`; viewport `maximum-scale=1, user-scalable=no` (startup check updated).
- **Data off skipped the lock**: supabase-js was loaded from jsdelivr, so offline there was no client and no lock. Now `www/vendor/supabase-2.120.1.js` (local). `lockIfSignedIn` falls back to the saved `sb-*-auth-token` user (fail closed). Last verified access is saved (`burhan_access_cache_v1`, cleared on sign-out) and used when the membership check fails for lack of internet (also on INITIAL_SESSION with no session), so fingerprint unlock works offline; re-checked on `online`. Test tools route `vendor/supabase` like jsdelivr.
- **POS**: owner's rule "added raises the float, withdrawn lowers it" already held on an open day; after closing, the closing wins. New **Add float / Withdraw float** buttons on POS Overview (owner) = money move Personal⇄POS (`BURHAN_BANK.open('floatIn'|'floatOut')`), usable any time; closed day: closing moves too, gain unchanged. Saved-day cards in POS/Charging Records redrawn (`.lux-day`: date, result, 2×2 opening/closing/added/withdrawn, note, Edit).
- **Money moves** now listed in Charging and POS record history (`financeFeedRows` reads `db.potTransfers`) and Charging "Recent activity".
- **Pay supplier**: "One-time supplier" switch (`m.oneTime`, left out of supplier lists).
- **Expenses**: amount has one box (focus ring on the outer box); Food first and default type.
- **Order messages** (`burhan-orderwa.js`): Accepted/Ready add "Pay to: Abdulhalim Salihu · 5872203907 · Moniepoint MFB" when money is due, and "Shop pickup: 8am to 10pm". Cloud business name changed from "BURHAN Business Testing" to **"BURHAN Business Store"** (businesses row).
- **Bell**: every stock line opens the product, every order line opens the order (with pickup/delivery); "Review orders" opens the new Orders page (it opened website settings).
- **Orders**: PICKUP / DELIVERY pill in the list and the order window; "How the customer gets it" box; order photos fall back to the phone photo and open full screen (`burhan-zoom.js`, Back closes).
- **WhatsApp closed the app**: `location.href = wa.me` made the WebView leave the app. New `window.burhanOpenWhatsApp(phone,text)` (`burhan-wa.js`) → native `BURHAN_ANDROID_WA_OPEN` (plugin method `shareTextAny` added in the workflow; with a number uses `shareTextToChat`); all wa.me page loads replaced.
- **Money lent**: history and record show the time (from `createdAt`); the WhatsApp payment receipt shows the real saved time (was "1:00:00 AM").
- **Add product**: label "Product title"; description with a **Paste** button; warn-me box empty by default ("No warning"); **Publish to Hub on** by default; sizes/colours typed once are kept (`db.customVariants`). "Pay from product money" stays on the last step (Save) for new products.
- **Product page (app)**: description under the title, 3 lines + More. Product cards unchanged (owner: don't crowd the cards).
- **Missing cost traced**: both sales were website orders with a **supplier product** (Test 3, supplier copy, cost 0). The supplier-cost box was hidden for website orders. Now shown, and the sale will not finish until each supplier item has what you paid the supplier.
- **Sync after restore**: label shows "Sync needs a look" when all queued records are conflict/blocked or the queue is full; tap opens the sync page. Small automatic backups (≈200 KB) are by design (section 30: photos already in the cloud are left out).
- **Shared receipt picture**: one clean white page (gold top bar, logo + name, RECEIPT no., amount, rows, items, Total between rules, footer). No navy band, overlapping card or torn edge.
- **Hub** (`hub-site/index.html`, owner uploads a zip): description right under the title (3 lines + More), "Product information" card removed, Pickup and delivery card; New arrivals include featured products (the newest one was featured, so the row looked broken); View all sorts Newest; cart "Complete your look" up to 16 (side scroll); **Home delivery: Coming soon** (disabled, pickup default); My orders asks for the phone number when the phone did not save it (no status call was being made → "Status unavailable"), phone saved at order time.

## 44. HANDOFF to the next session (18 Dec 2026) — superseded by section 45
**Start here.** Branch `claude/sharp-noether-0w2et9` (all pushed; no PR). Read section 1 (owner rules), then 42–44. Short, simple sentences.
- **No APK yet for section 43.** The owner stopped the build (run 50290951883 cancelled) to move to a new session. Latest APK on the phone is still **395**. Next step: ask the owner, then start the build (`gh api -X POST repos/abuhaseenat/BURHAN-Android-App-/actions/workflows/build-android.yml/dispatches -f ref=claude/sharp-noether-0w2et9`) and send APK 396 (see section 38 for how to fetch and send it).
- Checks already passed on the section 43 code: 4 `scripts/check-*.mjs`, workflow source check, contrast night/day/staff (0 problems), views.js (no errors).
- Hub zip with section 43 Hub changes was sent to the owner (`BURHAN_Style_Hub_site.zip`, hub-site + _headers); they upload it in Cloudflare Pages by hand. Not confirmed uploaded yet.
- Things to test on the phone with APK 396 (native parts not testable here): lock with data off + fingerprint; WhatsApp sends (new `shareTextAny` plugin method) and returning to the app; Add / Withdraw float; launch screen.
- Still open: **push notifications** for new orders while the app is closed (needs the owner's free Firebase project; never ask for keys in chat); opening animation "can be better" (owner gave no detail); deeper look at restore + sync conflicts if "Sync needs a look" shows; slim index.html (talk first); "clean the project" (section 35) when testing ends.
- **Not finished from the owner's list (tell the owner if asked):**
  1. Push notifications for new orders while the app is closed: not done (needs the owner's free Firebase project; never ask for keys in chat).
  2. Opening animation "can be better": not changed; ask the owner what to improve.
  3. Slow sync after reset + restore: only made visible ("Sync needs a look" → sync page). Root cause not found; needs a phone test (likely old-backup records conflicting with newer cloud records).
- Product title + short description: done as one description (first 2–3 lines under the photos, More for the rest), not a separate short-text field. Product cards unchanged (owner asked not to crowd them).
- "Pay from product money" for new products: already existed on the last step (Save); the owner has now found it. No change needed.

## 45. Last check, tab swipe, opening, POS Back, sync fix (18 Dec 2026, APK 396)
Owner: "run one last check, add a finger swipe between the tabs inside pages, then build." Then sent two videos (opening; POS Back) and said sync after restore "is not finishing at all".
- **Last check (all section 43 work):** 4 `scripts/check-*.mjs`, workflow source check, contrast night/day/staff 0, views.js no errors, modals.js no errors (modals2.js is an old script with stale selectors, not a failure). Smoke test in the simulator: Add / Withdraw float buttons and sheets, one-time supplier switch, Add product "Product title" + Paste, Food first, Orders page, calendar (z 12100) above the record window (12050), WhatsApp helper does not leave the page.
- **Tab swipe** (`www/burhan-swipe.js`, loaded last): slide left/right moves to the next/previous tab INSIDE a page (never between pages). Pages: POS, Charging, Product, Credit, Expenses, Lending (moneyLent), Money (bzMoney), Reports (summary), Sell, Orders, Products online. **Not on Home** (owner's choice). It presses the page's own tab buttons, so staff limits and Back rules stay. Page follows the finger (max 90 px), glides to the new tab; at the first/last tab it stretches a little and springs back. Ignored: 24 px screen edges (Android Back gesture), a box being typed in, sliders/selects, rows that scroll sideways, open windows. Tested with real touch events (owner and staff).
- **Opening (owner video):** the logo picture painted ~3 s late on the phone, so the ring drew around an empty space and an empty navy screen showed first; then a ~5 s hold while the big page loaded. Now the opening starts (`bzv-go`) only when the logo picture is loaded and decoded (max 2.5 s), and Android's own logo screen stays until then (`launchAutoHide: false`; hidden by the index.html prelude via `Capacitor.nativePromise('SplashScreen','hide')`, and by the shell after `window.__bzvReady`, max 2.5 s). The 1 s pause is gone (all delays −0.8 s; tagline ends at 2.85 s). The hold while the page loads remains (cause: the 1.3 MB index.html; "slim index.html" is still the real fix, talk first).
- **POS Back bounced** Reports ⇄ Overview forever (owner video). Cause: POS opened on Reports (last tab used), tapping Overview recorded "Reports" as the way back; Back then reopened Reports and the "Overview first" rule sent it back. Fix in android-shell.js: tabs pressed by Back are not recorded, and on the Overview-first pages (POS, Charging, Credit…) their remembered tab steps are dropped. Now: Back → Overview → leaves the page. Reproduced with the old code in the simulator, fixed with the new.
- **Sync never finished after a restore (root cause):** cloud logs showed ~220 pulls and 113 category reads but no `burhan_sync_execute_batch` since 17 Dec 13:48. A restore is ONE local save with hundreds of records; the processor refused any save with more than 100 commands (the cloud's per-call limit), marked them failed and stopped (`break`) on every run, so nothing after it was sent either. Fix in record-sync-processor.js: big saves are sent in parts of at most 100 (`sendGroups`); a sale and its stock changes, and every change of one record, stay in one part; products/categories first, then sales, then the rest. Check added to `check-sync-atomic-rejection.mjs`. Needs a phone test: open Sync after installing APK 396 and watch "Waiting to upload" go to 0.
- **Hub:** `www/style-hub.html` had missed the section 43 Hub changes; copied from `hub-site/index.html` (identical again). New zip `BURHAN_Style_Hub_site.zip` sent to the owner (not committed).

## 46. Hub banner ads and discount prices (2026-12-18)

Owner asked for product ads on the Hub and a "price cut" display. Agreed design: ads live inside the
top hero banner (no new section), warm cream look, photos shown whole (no background removal).

**Hub (`hub-site/index.html`, copied to `www/style-hub.html`)**
- `#heroBanner` now holds `#heroTrack` (scroll-snap carousel). Slide 1 is the old banner image with
  `#browseBtn`, unchanged. Then up to 3 ad slides (`.hb-ad`, `data-hero-ad=<product id>`), then
  `#heroDots`. Hero stays ~5.2 s, ads ~4.2 s; pauses 7 s after a touch; no autoplay with reduced motion
  or while the page is hidden / catalogue open. Tap an ad → `openProductDetails(id)`.
- Picks: `heroAdPicks()` = storefront-available products with a photo; owner picks (`p.ad`) first,
  newest pick first, then newest products fill to 3. Label = owner's label, else "HOT DEAL" when the
  product has a live discount, else "NEW IN". No products → only the old banner, dots hidden.
- Text sizes use container units (`cqw`) so phones and desktop look the same.
- Discount: `wasPrice(p)`, `offPercent(p)`, `priceHtml(p)`. Cards show the crossed old price and a red
  "−X%" badge at the photo's bottom-left (top-left is the in-cart badge, bottom-right the quick view).
  Product page shows old price, "−X%" and "Offer ends …". Quick view shows the old price.

**Cloud** – `public-store-catalogue` (deployed v11 on the testing project) now returns
`was_price` (only when higher than the price, price > 0 and the end date has not passed, Lagos time),
`offer_ends` and `ad {label: new|hot|pick, at}`. Read from `products.legacy_data`
(`wasPrice`, `wasUntil` 'YYYY-MM-DD' or '', `hubAd`). No new table or column.

**App (`www/burhan-store2.js`)** – Products online → ⋮ menu has two new rows:
- "Banner ad on website": label chips (New in / Hot deal / Our pick), Show as ad / Save / Remove ad.
  Saves `hubAd={label,at}` on the local product and calls `save()`; sync carries it in legacy_data.
- "Discount price": old price (must be higher than the online price), duration chips 3 days / 1 week /
  2 weeks / 1 month / No end date / Pick a date (app calendar). End day counts today, so "1 week" ends
  at the end of the 7th day. Live preview line. Saves `wasPrice`, `wasUntil`; Remove clears both.
- Product edit keeps these fields (it edits the same object). New `star` icon in `burhan-icons.js`.
- Needs a new APK for the app part. The Hub part needs the owner to upload the new zip.
- Update: "Offer ends" is a live countdown (`offerClockHtml`, ticks every second, days/h/m/s, turns red in
  the last 24 h, "This offer has ended" at zero). End = 23:59:59 Lagos time of `offer_ends`. Shown on
  the product page and on discounted banner ads (name clamps to one line there to make room).

## 47. Order alerts (cloud push, Firebase) (2026-12-18)

A new website order rings the phones of the owner and of active staff with `orders.read`,
even when the app is closed.
- **Owner's setup (done 2026-12-18):** Firebase project "BURHAN", Android app
  `com.burhan.businessstore`. GitHub secret `GOOGLE_SERVICES_JSON` (google-services.json text).
  Supabase (testing project) edge-function secret `FCM_SERVICE_ACCOUNT` (service-account JSON).
- **Cloud:** table `push_devices` (token, business_id, user_id; RLS on, no policies) with RPCs
  `register_push_device(p_business_id,p_token)` / `unregister_push_device(p_token)` (authenticated,
  membership checked, max 5 phones per person). Migration `20261218150000_push_devices_for_order_alerts.sql`.
  `public-order-create` v4 calls `alertNewOrder` (in `fcm.ts`) after the order is saved, via
  `EdgeRuntime.waitUntil`; it can never fail an order. `push-test` (verify_jwt) sends a test alert to
  the caller's own phones. FCM HTTP v1, OAuth JWT signed with WebCrypto, dead tokens removed
  (UNREGISTERED / NOT_FOUND / SENDER_ID_MISMATCH). Android channel `burhan-orders`, icon `ic_stat_burhan`.
- **Build:** step "Order alerts" writes `android/app/google-services.json` (checks the package name),
  rewrites `www/burhan-push-config.js` (`enabled:true` only with the secret), adds the white bag
  status-bar icon and the FCM default icon/channel meta-data. Without the secret the build still works,
  with alerts off.
- **App:** `@capacitor/push-notifications` 8.1.3. `window.BURHAN_PUSH` in `android-shell.js`: on
  owner/staff ready it asks permission once, creates the channel, registers and links the token. App
  open: the alert is shown with LocalNotifications and the orders list reloads. Tap → Orders page.
  ☰ menu → Reminders: "Order alerts" (on/off, blocked help) and "Send a test alert". Sign out unlinks.
  Phone reminders now use the same white status-bar icon (`LocalNotifications.smallIcon`).
- Not testable from the build machine (Google is not reachable from it): the first real test is the
  owner's "Send a test alert". Cloud logs show `test alert {...}` / `order alert {...}` lines.

## 48. Fixes after testing app 399 (2026-12-18)

- **Alerts "phone not linked":** the cloud's service role had no SELECT on `push_devices`,
  `online_orders`, `online_order_items` (old hardening). Granted (migration 20261218200000). This also
  fixed the Hub's order status ("permission denied for table online_orders" → 503).
- **Sync stuck:** (1) generic DELETE sent the local copy without `business_id` → "Record identity does
  not match" → whole batch refused. App now sends `{id,business_id}`; the cloud also rebuilds the record
  for DELETE so old apps pass. The error text now names table and ids. (2) Deleting/editing an
  `activity_history` line raised "append-only" and blocked the queue: now accepted as a no-op, the
  cloud keeps its history copy (migrations 20261218201000, 20261218202000). Confirmed: 200s from 20:20.
- **Tab swipe faster:** page follows the finger more (0.6), lighter flick/shorter distance commits,
  out 70 ms / in 170 ms.
- **Paste in Add product description:** the button had no handler. Now `pasteDesc()` reads the
  clipboard via `@capacitor/clipboard` 8.0.1 (`window.BURHAN_CLIPBOARD_READ`), appends, max 1000.
- **Home cards:** Products, POS, Charging, Expenses.
- **Money page → Moves tab** (owner): only money moves, grouped by day, tap a move to cancel it,
  "Move money" button, and **Personal money** balance: owner sets the amount now
  (`db.personalAccount={amount,at}`); moves after `at` change it; shown in the move sheet too.
- **Order messages:** Accepted and Ready (when money is due) ask the customer to send the payment
  receipt on WhatsApp.
- Alerts follow the account: linked on owner/staff sign-in on any phone, unlinked on sign-out,
  dead phones removed by Google's answer.

## 49. Handoff after app 400 (2026-12-18) — start here in the next session

State: branch `claude/sharp-noether-0w2et9`, all work committed and pushed. App 400 is on the
owner's phone. Order alerts work (owner confirmed the test alert). Sync works: the owner resolved
one conflict and the Sync page says up to date. Hub zip with ads, discounts and the live countdown
is built but **not yet uploaded** to Cloudflare by the owner (rebuild it after the Hub fixes below).

Owner's last requests, not done yet (do them in this order):
1. **Home sync button stays gold "Syncing…"** while the Sync page says up to date. Home uses
   `syncState()` in `www/burhan-home.js` (~line 91): counts every op in
   `BURHAN_SYNC_QUEUE.getState().operations`. The Sync page (`syncHTML()` in `www/burhan-store2.js`
   ~line 184) uses `BURHAN_STORE.syncState()`. Find which ops linger after a conflict is resolved
   (state names; queue defined at `www/index.html` ~line 5019) and make both read the same rule.
2. **Explain sync conflicts** to the owner in simple words (same record changed on phone and in
   the cloud; the app asks which to keep; nothing is lost until they choose).
3. **Banner ad and discount inside the product**, for any product, old or new. Today they are only
   under ⋮ on Products online (`adSheet(p)`, `dealSheet(p)` in `www/burhan-store2.js`). Export them,
   let them take a product id and fall back to the local product's price when there is no cloud
   row, and add both rows to the product's own page/edit screen. Tell the owner the 3 ads all say
   "NEW IN" only because no product is picked yet (auto-fill uses the "New in" label).
4. **Hub product page** (`hub-site/index.html`, copy to `www/style-hub.html`):
   - description shows about 2 lines, "More" opens the rest (`.detail-desc-wrap`);
   - smaller title;
   - Add to cart always within thumb reach (sticky bottom bar with price + Add to cart);
   - **no pre-selected variation**: the customer must pick; on Add to cart with nothing picked,
     show a short message and highlight the options (`renderDetailOptions(p)`).
   Then rebuild the Hub zip and `BURHAN_Hub_TEST.html` and send them.
5. **Order edit after the customer contacts the store and the owner allows it**: owner thinks it
   is a lot of work. Give a short proposal and effort estimate first; build only if agreed.

After the work: run `scripts/check-*.mjs`, the simulator tests, commit, push, add section 50,
build APK 401 and send it. Still open from before: owner phone checks (opening, tab swipe,
POS Back), slimming `www/index.html` (talk first), cleaning test data when testing ends.

## 50. Work after app 400 (2026-12-18, APK 401)

- **Home "Syncing…" stuck:** some uploads were marked `conflict` with no open choice left (e.g. "waiting for an
  earlier rejected save", or the choice was already made). The upload loop skips `conflict` ops, so they stayed
  forever. New `releaseOrphanConflictOps(q)` in `record-sync-processor.js` runs at the start of each background run
  and puts them back to `pending` (ops of an open choice, or listed in a held sale's `atomic_batch_operation_ids`,
  stay held). Check added to `check-sync-atomic-rejection.mjs`.
  One rule for both screens: `BURHAN_STORE.syncState()` (burhan-store.js) now covers queue limit and "N changes
  waiting to upload"; Home's `syncState()` maps it (warn → "Sync needs a look", wait → "Syncing…", ok → "Synced").
  The processor fires `burhan-sync-state` after each run and each conflict choice; Home redraws on it.
  Change the owner was told about: tapping the Home sync pill now opens Sync details (before: the sign-in window).
- **Banner ad and discount inside any product:** `BURHAN_STORE2.adSheet/dealSheet` take a product or id
  (`asP()`: website copy, else the phone's own product with its online/selling price). `promoRows(id)` adds both rows
  to the product page (wraps `itemDetailsContent`, above Restock/Adjust) and to the Edit screen (step 3, Online Hub).
  A brand-new product shows a hint: open it after saving. Rows refresh after saving.
- **Hub product page** (`hub-site/index.html` = `www/style-hub.html`): no option is pre-selected
  (`renderDetailOptions`, `openProductDetails`); Add to cart with nothing picked → `detailNeedPick()` (red outline,
  shake, "Please choose an option first.", scrolls to it). Description 2 lines, "More" only when there is more
  (`detailDescMoreCheck`). Smaller title. Sticky bottom bar `#detailBuyBar` with price + Add to cart (style block
  `#hubDetailBuyBar` before `</body>`). Tested at 390 px and 1280 px in a Hub simulator with fake catalogue data.
  Hub zip + `BURHAN_Hub_TEST.html` rebuilt and sent; owner uploads by hand (no Cloudflare secrets, so pushing does
  not deploy).
- **Order edit: dropped by the owner (2026-12-19).** They meant customers editing their own orders; too long. A wrong
  order is handled on WhatsApp: the owner rejects it and the customer orders again. Do not build it.
- **Hub description toggle (2026-12-19, owner):** no orange "More". A drop arrow (chevron) on the right of the
  description, same colour as the text (rgb 83,97,106); it turns up when open. Not an APK change, Hub zip only.
- Note: `www/burhan-stage2.css` no longer matches `tools/design-tests/stage2.src.css` + the build script
  (hand edits since). Do not rebuild it from the source; add rules by hand to both.
- Checks: contrast night/day/staff 0, views no errors, modals no errors, 4 `scripts/check-*.mjs`, workflow source
  check, Hub script syntax + Hub workflow checks.

## 51. After app 401 (2026-12-19, no APK yet: owner wants the next build to be the last for now)

- Owner screenshot: Sync page "2 changes waiting", "Sync finished · 0 uploaded", "Last sync —". Cloud logs: only
  pulls, no `burhan_sync_execute_batch` since 18 Dec 20:58, so the 2 ops are stopped on the phone before sending
  (failed / blocked, e.g. a deleted sale: the processor refuses sale DELETE for ever). Their states are only on the phone.
- **Sync page → "Waiting to upload" list** (`waitList`, `opWhy` in burhan-store2.js): each op with what it is
  (Sale · deleted · name), why it waits in plain words, and for stuck ones (failed / blocked / not allowed)
  "Remove from list" (confirm sheet; `BURHAN_SYNC_QUEUE.discardOperations`). The change stays on the phone only.
- `BURHAN_STORE.syncState()`: when every waiting op is failed/blocked → warn "N changes could not upload"
  (Home: "Sync needs a look").
- **"Last sync" fixed:** `lastSyncAt` was never saved (setStatus is never called). Now saved after every run.
- **"Check first" redesigned:** no more `window.confirm` wall of text. `checkFirst()` sheet "Phone and cloud check":
  summary line, table Record / In the cloud / Only on phone, plain note, Close / Sync now. Uses `preview()`.
  Sync toast adds "· N still waiting (see the list)".
- **Pending-order reminders** (burhan-notify.js `plan()`): while `window.BURHAN_PENDING_ORDERS` has orders,
  phone reminders at 10:00, 14:00, 18:30 (today + tomorrow, ids 7011–7016), owner and staff with orders.read.
  Refreshed on `burhan-orders-updated`; none when no pending orders. Off with the other reminders (☰ → Reminders).
- Checks: contrast night/day/staff 0, views no errors, 4 check scripts, workflow source check.

## 52. Charts and market quick-capture plan (2026-12-19, still no APK)

Done (commit 93646ea, all checks pass: contrast night/day/staff 0, views errors [], 4 check scripts, source check):
- POS, Charging and Products "Last 7 days" now use the Reports chart engine (`window.BURHAN_CHARTS` from burhan-reports.js; ids start with `b`, Reports ids with `c`, so a Reports redraw never removes them; `drop()` clears only charts no longer on screen). A tap on a day shows it ("Yesterday · −₦1,200", "No record"). A line above shows the 7-day total and daily average. POS uses green/red, others blue. Day labels: Sun…Today.
- Tap tooltips now work on any `.bzr-chart`, not only inside Reports.
- Movement: bars grow (negative bars grow down), lines draw, donut rings draw, the area and end dot fade in, side bars widen. All inside `@media (prefers-reduced-motion:no-preference)`. Checked: 6–13 animations per Reports tab, 0 with reduced motion. Rules appended by hand to burhan-stage2.css and stage2.src.css (do not rebuild).
- Testing note: do not use `scrollIntoView` in tests on these pages; `.bz3-card` has overflow hidden and gets scrolled inside. Use `window.scrollTo`.

Market trip: PLAN AGREED IN PRINCIPLE (owner answers 2026-12-19). Waiting for the owner's OK on the plan below before building.
Owner answers: money is recorded only when sorting; owner only for now; save shop by shop; a trip total with transport and other costs; all entered records stay viewable; when sorting, the owner picks the source to take the money from (Products, POS, Charging or Expenses).

Plan:
1. Start a trip: a "Market trip" button (Stock page and Home quick actions, owner only). The trip gets today's date; a name is optional.
2. Shop by shop: "Start shop" asks for the shop name (empty = "Shop 1", "Shop 2"…). In the shop: snap a photo, then price, quantity and an optional short note. One tap saves; the camera is ready for the next item. Each item is saved to the phone the moment it is entered, so nothing is lost if the app closes.
3. "Finish shop": shows the shop total and the list of its items (edit or delete any). Then "Start next shop" or "Finish trip".
4. Trip costs at any time: transport, loading, food or other, each with an amount and an optional note.
5. Trip summary: each shop with its total, the trip costs, and the whole trip total. Tap a shop to see its items with photos.
6. Past trips: a list of all trips; every shop and item stays viewable after sorting (marked "Sorted").
7. Sorting (on the trip, item by item, or a whole shop at once): Make new product (Add product opens with photo, cost and quantity filled in), Add to a product I have (restock: choose product, the quantity and cost are added), or Delete. Each sorted item asks "Take the money from": Products, POS, Charging or Expenses. Trip costs are sorted the same way and are saved as expenses from the chosen source. Nothing touches money or stock until it is sorted.
8. Works without internet (it is not a sale). Photos are made small, as for product photos. Trips are kept on the phone and synced like other records once agreed; old sorted trips can be cleared to save space.
9. Stock page shows "N to sort" until every item is sorted.

## 53. Market trip built; old float boxes removed (2026-12-19, still no APK)

Market trip (new file `www/burhan-trip.js`, owner only; buttons: Stock page tools "Market trip" with a to-sort count, Home quick action):
- Trip (optional name, optional budget) → shops (name optional = "Shop N", phone, picked from suppliers/recent shops) → products (photo from camera or gallery, price of one, how many, or "Bought by pack": packs × pieces (default 6, owner: shoes come 6 in a pack) and pack price; optional name/note with a "last time you paid" hint from earlier trips or the product's cost).
- Finish shop: Paid all / Paid part (rest = owed), "Paid with" Opay 1 / Opay 2 / Moniepoint 1 / Moniepoint 2 / Cash (a label only, owner's request), save shop to suppliers, receipt photo. Pay balance pays from product money (BURHAN_BANK.paySupplier, note includes "paid with") and is kept on the shop (payLater). Pay supplier sheet shows a note when trip money is owed.
- Trip costs (Transport / Loading / Food / Other, paid with) are recorded as expenses from Product / POS / Charging / Other through the old expense form (its balance rule applies).
- Sorting (only after Finish shop): New product → Add product opens filled in (`BURHAN_PRODUCT_WIZARD.openPrefill`, banner "From market trip", the wizard's own "pay from product money" switch is off), money taken on save via `BURHAN_TRIP.newSaved`; Add to a product I have → restock with size shares, optional new cost/price, history log "Restock"; Delete. Money source: Product / POS / Charging / Personal; non-Product sources are moved into product money first (BANK.move), then paid (new_stock / restock movement), so stock is never an expense. Only the amount paid at the shop is taken when sorting; owed money is paid later with Pay balance.
- Share on WhatsApp (text summary), finish/reopen trip, delete item/shop/trip (photos removed from phone and cloud; sorted stock and recorded money stay).
- Storage: records in `db.marketTrips` (phone + daily cloud backups). Photos: JPEG, longest side 720 px, quality .62 (~40–70 KB), in their own IndexedDB `burhan_trip_photos_v1` (keys `trip:<itemId>`, `trip:receipt:…`), never inside the records (the field names are `pic`/`picPath`, not `photo`, because save() strips `photo`). Uploaded once to the private bucket `burhan-business-testing` at `<businessId>/trips/<tripId>/<itemId>.jpg`; shown from a signed URL if not on the phone.
- Class prefix `bzmk-` (bzm- is used by other screens), button attribute `data-m`/`data-mo` (data-k is caught by burhan-stocktools' global listener — do not use it). CSS uses `:is(.bzmk,#bzmkX)` to beat `.bzd-sheet button{font:inherit;min-height:0}`.
- `BURHAN_BANK` now also exports `balance(k)`.
- Simulator test (scratchpad trip-test.js): trip, shop, 2 items (one by pack), part paid, cost recorded, restock from POS (POS −15,000, product money unchanged, qty +3, cost updated), new product from POS (−5,000), Pay balance 19,000, share text, no errors; night and day screenshots checked.

Old float boxes removed (owner: avoid clashes): the POS record form's "Float Added / Float Withdrawn" boxes are hidden (values kept, so editing a day keeps them) with a note pointing to Add float / Withdraw float; Close the day no longer has "Money added or taken out today?" boxes, it only shows the day's float in and out. Staff cannot add float now (Add float is owner only).

Next: storage page redesign and a plan to manage storage (owner asked 2026-12-19).

## 54. Storage page and POS record window (2026-12-19, no APK yet)

Done (commit 1cae99b):
- `www/burhan-storage.js` + migration `20261219120000_storage_usage_report.sql` (applied on the testing project).
  `burhan_storage_usage(business)` (owner only) returns real cloud file sizes by kind (backups, product photos,
  sale files, trip photos, other), old product photo copies no product uses, database size, and the free-plan limits.
  The page shows Cloud space (files out of 1 GB, records out of 500 MB, status chip), what uses space, what is on this
  phone (records, product photos, trip photos, app cache) and the old tools (Back up now, Backup history, Biggest photos).
  First real numbers: backups 119.7 MB (40 files), product photos 15.2 MB, sale files 1.1 MB, old copies 11.9 MB (296), DB 22 MB.
- `www/burhan-recform.js`: dresses `#luxRecordEntryModal` whenever it appears (MutationObserver; edits open it through
  editPOSRecord, not openForm). Sheet look, day title, live gain/loss card (closing − opening − added + withdrawn),
  last day's closing with "Use as opening", float in/out line, charging income vs last day. Saving untouched.

Storage management plan (proposed to owner, NOT built):
1. Clean old photo copies: one button lists the files no product uses (now 296, 11.9 MB) and deletes them after OK.
2. Backup keep rule: keep the last 7 daily backups, then 1 a week for 4 weeks, then 1 a month. Older ones are removed
   by the daily backup itself. Expected about 15 files instead of 40+ (about 45 MB instead of 120 MB). Single backups can
   also be deleted from Backup history.
3. Trip photos: after a trip is fully sorted and older than 60 days, offer to remove its cloud photos (records stay).
4. Warnings: a Home notice at 70% and 90% of either limit.
5. Phone space: a "Clear app cache" button (safe: photos and records stay).

## 55. Storage tools built + full check journey (2026-12-19, no APK yet)

Storage (commit after 1cae99b):
- Migration `20261219140000_storage_old_photos.sql` (applied): `burhan_photo_refs` (private) finds every product photo path named by
  products (any field), sale items, online order items or the store logo. `burhan_storage_old_photo_list` (owner) lists unused
  product photos older than 3 days. The usage report uses the same rule (now 275 files, 10 MB).
- Storage page "Free up space": old photo copies (phone also skips any path its own records name), backup keep rule,
  old trip photos in the cloud (sorted, older than 60 days; `t.cloudCleared` stops re-upload), trip photos on this phone
  (sorted trips already in the cloud). Each asks first.
- Backup keep rule (index.html applyBackupRetention, runs after every backup, also `window.BURHAN_BACKUP_TIDY`):
  all automatic backups of 7 days, newest per week for 4 more weeks, newest per month up to ~6 months, newest 3 manual,
  newest 3 pre-restore. Before: 25 automatic + 5 manual + 10 pre-restore (114 MB).
- Home bell: "Cloud space getting full" at 70%, "almost full" at 90% (owner's phone measures once a day,
  localStorage `burhan_storage_level`).

Full check (simulator, owner + staff, night + day, 360 and 390 wide; every view, every safe button, all main sheets;
Hub at 360/412/1280: browse, product, options, cart, checkout, review, send, success, Track my order):
- Fixed: Customers list empty when opened right after Search. Cause: burhan-polish keeps a closing window on screen
  190 ms with its inner ids, so the new window drew into the old one. Polish now strips inner ids at once; search.js
  looks inside the open window only.
- Fixed: Sync details page wider than the screen (hero glow not clipped: `.bzw-hero` needed position:relative).
- Fixed: money statement showed "+₦0" / "−₦0".
- Cloud: `public-order-status` failed with "permission denied" on 18 Dec until 20:40 (service_role grant); fine since.
- Advisor warnings are expected (owner/member checks inside each security-definer function). Leaked password
  protection is a paid-plan feature.
- Hub: Home delivery is "Coming soon" on purpose (owner decision pending).
- Test helper `tools/design-tests/modals2.js` is out of date (fails the same before these changes); not a product bug.

## 56. App 402 + main file cleanup started (2026-12-19)

App 402 (release apk-build-402, commit 735261c) sent to the owner. Contains everything up to section 55 plus:
- Smoothness: Home, Money, Stock and Sell no longer rebuild when nothing changed. Cause on Home: glossy icons got
  a new gradient id each draw, so the html never matched (`sameHtml` ignores `bzG<n>`). Home bars grow only the first
  time (`#bzHome.bzh-seen`); looping glows use one clock (`--bzh-t` negative delay) so they do not restart.

Cleanup of `www/index.html` (1.3 MB: ~870 KB inline JS, ~320 KB inline CSS, ~317 KB of it base64 pictures).
Rules (owner asked for careful work):
1. One small step per commit. Never mix cleanup with new features.
2. Prove before removing: trace (insert a marker call, drive the simulator: audit of every view and button as owner
   and staff, journey of all sheets, POS record, cart, trip, float, charts), then search for any reference that keeps
   the old copy. Tool: `tools/design-tests/find-dead-functions.js` (exact extents with a JS parser).
3. Full checks after each step (contrast x3, views, modals, the 4 check scripts, source check, audit, journeys).
4. No APK for cleanup alone; bundle several steps, then owner phone check.

Done:
- Step 1 (commit after 735261c): 17 old copies of functions that a later copy always replaced (13.5 KB). The test
  `check-android-startup.mjs` was matching one dead copy (showSalesPanel with Held sales); the live copy now has that
  behaviour (old hidden Sales page only).

Next steps, safest first (measure each before doing it):
2. Old hidden Home dashboard `#burhanLuxuryDashboard` (several renderDashboard generations, b2-* CSS, 13 base64 icons
   in `BURHAN_V3_ICON_ASSETS` ~240 KB). Hidden but still redrawn on every Home visit. First stop drawing it while
   `#bzHome` exists, trace, then remove. Note: `renderGeneralActivity@2702` is still wrapped by phase5 (keep).
3. Old hidden lists still redrawn: Stock (`stockList`, `filterCat`), Reports (`dailySummary`, `phase6ReportCards`,
   `v46ReportVisuals`, `phase6ReportTable`). Check nothing reads them.
4. Logo base64 is in the file twice (57 KB each): keep one.
5. Old CSS blocks (luxury-35, stage33, v41 POS, v42 Charging, v43 Products, dashboard-v2): use Chrome CSS coverage
   over all simulator runs to list rules that never match; remove in small groups with screenshots before/after.
6. Move the remaining live inline scripts into their own files (move only, no edits).

## 57. App 403 (2026-12-19)
- Market trip: "Finish trip" shows on the trip page even while a shop is open (finishes that shop first, then the trip). A finished trip has one "Sort products · N left" button that walks every unsorted product across all shops.
- Phone Back in Market trip goes one step at a time: sort choice → three options → trip → trips list. Back from Add product opened from a trip returns to the sort window (nothing saved). Hook: `BURHAN_TRIP_BACK`, called by android-shell closeTopmostOverlay when the top layer is `.bzmk`.
- Storage: `burhan_photo_refs` now stops a path at "|" (old products keep photos as one "a|b|c" field), so those files are no longer counted as old copies (migration 20261219160000).
- Home flicker (owner still saw it on 402): two more causes fixed. (1) the edge light was switched off while Home was hidden and on again on return (burhan-motion IntersectionObserver now ignores size-0 hidden pages); (2) Recent activity rows faded in on every return (`#bzAct .bza-shown`). All looping glows are put back on one clock when a page is shown (`BURHAN_CLOCK_SYNC`, loop 1386000 ms), so they carry on instead of restarting.
- Cleanup step 1 (section 56) is in this build too.

## 58. App 404 (2026-12-19)
- Home flicker while SCROLLING (owner video on 403): the edge-light beam (`::before`) was created when a card scrolled into view and removed when it left; creating it mid-scroll blinked the card on the phone. Now the beam is always drawn and only paused off screen (`:not(.bz-lit)::before{animation-play-state:paused}`); on scroll-in it is put back on the clock (`litSync`). Simulator: 9 beam starts/cancels during one Home scroll before, 0 after.
- Market trip: "Sort products · N left" counted unrecorded trip costs as products ("2 left", "Nothing to sort"). Now products and costs are counted apart; after the last product (or when only costs are left: "Record trip costs · N left") each unrecorded cost opens one after another.

## 59. Cleanup step 2a (2026-12-19, after app 404; not in an APK yet)
- Removed the old hidden Home dashboard: `BURHAN_LUX.renderDashboard` (built `#burhanLuxuryDashboard`, ~60 KB of hidden HTML on every refresh), its calls in `refreshAccess`/`refresh`, its number-colour selectors, and the dead `[data-b2-action]` click handlers (only that dashboard had those buttons).
- Removed every CSS rule whose selector only targeted `#burhanLuxuryDashboard` or `.b2-*` (index.html style blocks, burhan-design.css, burhan-stage2.css, stage2.src.css), with a postcss script (rules with other selectors keep them). ~55 KB less.
- Kept for later steps: `BURHAN_V3_ICON_ASSETS` (still used by the hidden old nav `#burhanLuxuryNav` and `img[data-v3icon]` tiles), the legacy `renderDashboard`/phase5/phase6 writers of the hidden `#home` children (`ensurePhase5Data` must stay).
- Proof: all checks, contrast night/day/staff, views, modals, audits (owner, staff, 360 px), journey, trip/float/charts/record-form/storage tests, trip Back test, Home return test: no errors, no changes.

## 60. Cleanup step 2b (not in an APK yet)
- Removed the old hidden bottom bar `#burhanLuxuryNav` (`BURHAN_LUX` nav(), its access toggles, active-state code, motion bounce), the old hidden More tiles and "Business tools" in `#more` (the section stays; burhan-more.js draws `#bzMore` in it), `addMoreLinks`, the Phase 6.2 More selection layer of showTab, `BURHAN_OPEN_PRODUCT_FEATURE`, and `BURHAN_V3_ICON_ASSETS` (~200 KB of webp icons; nothing visible used them). CSS for those removed with the postcss script.
- check-android-startup.mjs: the two asserts about the old More tiles now check the new More page (`burhan-more.js` add product action).
- Decided NOT to remove the legacy `renderDashboard` (2720) / phase5 / stage32 wrappers: they also run `renderGeneralActivity`, `renderProductFinance`, `ensurePhase5Data`; little to gain, real risk.

## 61. Cleanup steps 3 and 4 (not in an APK yet)
- Step 3, logo: the logo base64 was written twice in index.html. `BURHAN_LOGO` now reads the header picture (`#burhanTopHeader img.brand-logo`), which sits earlier in the page. 57 KB less. Receipts, menus and the receipt settings preview get the same picture.
- Step 4, unused CSS: removed selectors that need a class or id written nowhere in the app's HTML/JS (dynamic prefixes like `'abc-'+x` and `abc-${x}` count as used). Tool: scratchpad `pc/deadcss.js` (postcss). 216 rules dropped, 31 trimmed, ~30 KB (burhan-stage2.css, index.html styles). stage2.src.css was not re-synced for these removals (it is only a reference copy; never rebuild stage2.css from it).
- Proof: screenshots of all 20 pages before/after differ only as much as two runs of the same build (moving glows); full test set passes.
- index.html is now ~950 KB (1.3 MB before the cleanup).
- Not done, on purpose: moving the inline scripts into files (changes nothing for the owner, real risk to load order), and the legacy hidden-Home writers (section 60).

## 62. Opening polish and final build (app 405)
- Owner saw 3 new opening samples and chose to keep the current opening, polished. Samples: scratchpad only (not committed).
- Coin turn: the back of the coin is plain gold (`.bzv-coin::after`, image backface hidden); it used to show the logo mirrored ("NAHRUB").
- "BURHAN" letters use the header gold (#fff4d6 → #f2c25b → #c9892e).
- Hand-off to the lock screen (owner: "the logo jumps to the lock logo"): when this phone has a saved sign-in (`sb-*-auth-token`) the opening now waits for the sign-in check that builds the lock (`securityReadyPromise`, max 4 s) and for the lock picture, then two frames + 140 ms so the lock is drawn before the flight. Flight 1 s, gentler easing. The other parts fade with a Web Animations opacity fade, not `filter:opacity` on full-screen layers (that made the phone drop frames during the flight). No saved sign-in: no wait, the logo flies to the Home header as before.
- Pause after the tagline 250 → 120 ms.
- Simulator test of the lock path: seed `sb-test-auth-token` {user:{id,email}} in localStorage (scratchpad `_rv_tmp.js <html> <outdir> 1`).
- Supabase cleanup: WAIT for the owner's clear order.

## 63. App 405 rejected, back to the 404 opening (2026-12-19, app 406)
- Owner on 405: the flicker was much worse, and the opening wait did not help. Owner prefers the previous opening.
- Opening: `www/android-shell.js` restored to the app-404 version (commit 93e537b). The 405 coin back, gold-name gradient and lock-wait were removed from index.html too. Do not change the opening again unless the owner asks.
- Flicker: the app-404 idea (edge light always drawn on every card, paused off screen) made a graphics layer for every card; on the phone that made cards change brightness and the Today amount vanish. Undone: the light is again only on cards marked `bz-lit`, but the watcher now marks cards 320px before they scroll in (`rootMargin:'320px 0px'` in burhan-motion.js), so a light is never created while the card is in view.
- Lesson: never make every card's animation always present. Test on the owner's phone before calling a flicker fixed.
- Cleanup (steps 2a-4) stays in.
- Supabase: wait for the owner's clear order before any cleanup.

## 64. Ready (2026-12-19, APK 406)
- Owner: "everything is ready now".
- Decided: stay on the testing Supabase project for real work (moving to the paused one is too risky for a working system). Hub home delivery stays "Coming soon".
- Owner asked that everything needed to continue lives in GitHub. Added `CLAUDE.md` (and the same as `AGENTS.md`) at the root as the start-here summary; `docs/NEXT_SESSION.md` points to it. All test tools that lived only in the session scratchpad are now in `tools/design-tests/` with `tools/design-tests/regression/run-all.sh`.
- Waiting for the owner's clear yes to delete all test data (no backup: the owner says it is all test data).

## 65. Test data deleted (2026-12-19)
- Owner's clear order: "Yes delete all the test data now". No backup (owner: it is all test data).
- Database: truncated products, sales, sale_items, sale_payments, debts, debt_payments, expenses, pos_records, charging_records, activity_history, online_orders, online_order_items, business_backups and all business_sync_* tables. Sequences not reset (phone cursors stay valid).
- Kept: businesses (1), business_members (2), categories (10), online_store_settings, push_devices.
- Storage: direct SQL delete is blocked by Supabase, so a one-time edge function `storage-wipe-once` removed all 141 files in burhan-business-testing and all 40 in burhan-business-backups. It was then redeployed as a do-nothing (410). Storage is now 0 files; database 15 MB.
- The session network was allowed to reach sfpaxlsarbnemzpzwylt.supabase.co for this (owner approved).
- Phones still hold the old records locally. Each phone (owner and staff) must clear the app's storage in Android settings and sign in again before use, or the phone could send old records back.
- Owner cleared the phone and signed in; the cloud stayed empty (only a new 1 KB automatic backup). 5 junk test categories deleted; 5 real ones kept.

## 66. Phone reminders: everything in the bell rings (2026-12-20, APK 407)
- Owner: the test alert did not ring; make everything in the bell send a phone notification; close the day 9:30 PM, night summary 10 PM, opening 7:30 AM; pending orders 3 times a day or more.
- Cloud check: the 6 test alerts at 6:55 AM were all accepted by Google (`sent:1`, one old phone token removed as UNREGISTERED). So the cloud side works; the phone did not show them (likely Do not disturb, the "Website orders" notification category off, or battery saver). The app now says this after a test.
- New `www/burhan-notify.js` plan (ids 7020-7071, 7099 = test): 7:30 AM good morning (POS opening + yesterday's missing), orders 9:00/12:00/15:00/18:00/20:30, stock 12:30, charging 5 PM, close the day 9:30 PM, summary 10 PM (owner), Monday health 9 AM, cloud space noon. The fixed daily ones are also set 3 days ahead with plain text, so they ring even if the app is not opened.
- New channel `burhan-reminders` (importance 4, pops up) replaces `burhan-daily`. Cap raised to 40.
- Menu → Reminders: new "Test reminder" (the phone rings by itself in 5 s; says if notifications or a category are blocked; offers the "Alarms and reminders" setting so reminders ring on time).
- Test: `tools/design-tests/notify-test.js` (in run-all.sh).

## 67. Partner share from charging (2026-12-20, APK 408)
- Owner: their brother put money in; every week he gets a percentage (about 15%) of ALL charging money, paid on Friday. It continues until he collects his money; then it stops. No tab of unpaid weeks. Must be able to pause (e.g. after a loss). Suggested amount rounded DOWN to whole thousands (4,600 → 4,000). Show monthly totals in the charging summary.
- New `www/burhan-share.js` (loaded after burhan-records.js). Data: `db.partnerShare` {name, pct, invested, start, paused, pauses[], collected, paid[{week, expenseId, with}], pctLog[]} (phone + backups).
- Week = Saturday to Friday (key = the Friday). Suggest = floor to 1,000 (under 1,000: to 100).
- Paying saves a normal Charging expense, category "Partner share" (through the expense form, like trip costs), so balance, reports and cloud stay right. A payment counts only while its expense exists.
- Charging page card (owner only): this week + Pay, this month, paid so far, his money, last 4 months; "Statement and settings": monthly list, payments, WhatsApp statement, change %, pause/resume, "He collected his money" (a money move from the chosen money to Personal, not a cost; ends the share).
- Friday 6 PM reminder (ids 7072/7073 in burhan-notify.js) unless paused, ended or already paid.
- Test: `tools/design-tests/share-test.js` (in run-all.sh).

## 68. Startup error on an empty shop (2026-12-20, APK 409)
- Owner's phone (no products yet) showed "Product photo storage could not be prepared…" on start.
- Cause: cleanup step 1 removed an early copy of `posResult` (script 5); the kept copy is in script 6. With no product photos, the photo step finishes at once and drew the screens before script 6 loaded, so `renderDashboardPhase5` failed, and the photo step's catch showed the wrong message. Tests used seed data with photos, which hid it.
- Fix in `load()` (index.html): wait for DOMContentLoaded before the first draw; a draw error no longer shows the photo message.
- New test `tools/design-tests/empty-start-test.js` (empty shop, and nothing saved) in run-all.sh.
- Lesson: when removing an "old copy" of a function, check the kept copy is in the same or an earlier script block, and always test an empty shop.

## 69. No running light on cards (2026-12-20, APK 410)
- Owner's video on 409: cards still flicker while scrolling; icons in "Quick actions" and "Online store" vanished for a frame. Owner: "if this animation is the problem can't we use a different one".
- Cause: always-running animations: the spinning edge light (`bzSpin`, a 200%-size rotating layer behind every card: 7 on Home), the Home bars breathing (`bzBreathe`, 7), the hero glow drift (`bzDrift`), and button shines repeating every few seconds. The phone redraws them all while scrolling.
- Change (end of burhan-stage2.css / stage2.src.css, `:not(#bz6)` rules): every card's edge is now a still gradient in its own colour (same look, no motion); bars, hero glow and page hero glow are still; button shine runs once. Left running: only the tiny LIVE dot. burhan-motion.js no longer switches `bz-lit` while scrolling.
- Running animations: Home 16 → 1, POS 5 → 0, Stock 4 → 0.
- Rule from now on: no infinite animation on cards, lists or anything that scrolls.
- Owner then chose (with a video of their first app): all 3 touches, dimmer. Cards rise once when the app opens (after the opening and the lock screen); a soft light moves back and forth on the big "Today's gain" card only (`.bzh-shine`, 4.2 s each way, transform only: the one allowed loop besides the LIVE dot); a soft glow and small press when a card is tapped (`.bz-tapfx`). Code: end of burhan-motion.js and burhan-stage2.css.
- Bug found by the tests: the still edge layer sat above buttons on some cards (taps missed). Fixed with `z-index:-3; pointer-events:none`.
- APK 411 (owner: "I meant slower, not dimmer"): big-card shine thinner (18% wide) and brighter again; tap glow back to sample strength and slower (0.9 s); other cards shine once at random every 2.5–6 s (`.bz-sweep` child added for 1.6 s to one card fully on screen, skipped while scrolling).
- Owner then sent the right video of their first app. Added (APK 411): every card's coloured edge breathes slowly (`bzEdgeBreathe`, ::before opacity .45↔1, 3.6 s, staggered) with a still soft coloured glow around the card (box-shadow); the big card's inner glow drifts again (`.bzh-fx`, bzDrift 14 s); the tall bar glows (`bzBarPulse`, opacity). All opacity/transform only, no layer added or removed while scrolling. If the phone flickers again, these loops are the first thing to switch off.
- Owner on 410 video: "the shine is still bright and wide". Big-card shine now 10% wide, peak .13, 6.6 s each way; random card shine (`.bz-sweep`) 13% wide, peak .15.

## 70. Comet light on card edges (2026-12-20, APK 412)
- Owner wanted the old spinning edge light back but lighter. Instead of a big layer twice the card's size spinning behind each card, a small dot with a short tail (`<bz-comet><i>`, 46×3 px) travels round the card's edge for ever (`offset-path: inset(0 round r)`, 6–9 s a lap, own speed per card). Added by burhan-motion.js `comets()` to `.bzh-hero,.bzh-card,.bzh-mini,.bzs-card,.bz3-card`; its start follows the clock so a redrawn card carries on where it was; paused while the card is off screen. Owner liked it ("goes round for ever, better than the one that restarts").
- Day mode: big-card shine and random card shine are warm gold (were cream, invisible on light cards).
- Soft rise fix: it played behind the lock screen and gave up after 30 s; now it waits until the lock is gone and plays again after each unlock.
- If the phone flickers again: switch off, in this order, the breathing edges (`bzEdgeBreathe`), then the comets.

## 71. Smoother Home (2026-12-20, APK 413)
- Owner on 412: Home a little slower, comets pause while swiping (only on Home). Asked to remove the soft rise.
- Comets now move by transform with Web Animations (keyframes along the card's rounded edge, worked out from the card's size; ResizeObserver redoes them), which the phone's graphics chip runs on its own. offset-path (412) needed the main thread, so it stopped while swiping. Off-screen comets pause; they rejoin the clock when seen again.
- Soft rise removed (riseOnce gone).

## 72. Reminders did not ring at 5 PM (2026-12-20, APK 414)
- Owner: the 5 PM charging reminder didn't ring. The plan is right (simulator: 7045 at 17:00 today + 3 days ahead). Likely cause: on Android 12+ an app needs "Alarms and reminders" (exact alarms) to ring on time; without it the phone may delay or drop them (battery saving). local-notifications 8.3 falls back to inexact.
- Fix: the build adds `USE_EXACT_ALARM` (granted by itself on Android 13+, fine for an app not on the Play Store) and `SCHEDULE_EXACT_ALARM` to the manifest (build-android.yml, Order alerts step).
- New menu row "Reminders check" (replaces the "Test reminder" row; the test button is inside it): shows notifications allowed, on-time reminders, reminder sound on, the battery tip, and the next reminders saved on the phone with day and time (`BURHAN_NOTIFY_STATUS` in android-shell.js). Ask the owner for a screenshot of it when reminders are missed.

## 73. POS day: expected money, gain, short money (2026-12-20, APK 415)
- Owner's rule: expected in POS = opening + float added − withdrawn − POS expenses that day + money moved into POS that day.
  Closing above expected = gain. Below = short.
- Code: `posCut`, `posDayFlows`, `posExpected`, `posResult` in `www/index.html` (all on `window`). Every screen uses `window.posResult`.
  An expense stamped after the day was closed does not change that day's gain; it comes off the POS balance instead.
- Short money: `www/burhan-posday.js` sheet "Money is short". Choices: Count again, I found it (adds to closing),
  Loss (with a reason), Missing (no reason), Check later. Record fields: `closedAt`, `missingStatus` (check/loss/missing),
  `missingAmount`, `missingReason`. Missing counts as a loss.
- "Check later": bell item and a 7:35 AM reminder (ids 7024–7026) until settled. Reports (Service) show POS losses,
  missing money and money still to check. Test: `tools/design-tests/posday-test.js`.
- Product title is optional (owner: "if I leave it empty it stays empty"). No automatic name. Test: `notitle-test.js`.

## 74. Total business money, Personal expenses, sizes, title paste (2026-12-20, APK 416)
- `www/burhan-worth.js` (owner only): for POS, Charging, Products = money in it now + money lent out from it still owed
  (+ credit customers owe, for Products) − money kept there for other people. Loans are split by their funding source.
  Lent from Personal/custom shows as "Other money" and counts in the grand total. Home card "Total business money"
  (Money section) and a "Total with money lent" line on each business page hero; both open the sheet `#bzWorth`. Test: `worth-test.js`.
- Expenses: new category "Personal" (person icon, blue).
- Add product: sizes show in number order (a new size like 33 shows first); a size typed in "Other size" is saved
  to the list even without tapping +, with a message. Sizes are kept in `db.customVariants` on the phone.
- Paste button inside the product title box (native clipboard). Test: `extras-test.js`.

## 75. Freeze fix: bell with nothing to do (2026-12-20, APK 417)
- APK 416 froze after saving charging income in Close the day, and then on every opening. Cause: when the bell's
  to-do list became empty, `bell()` in `www/burhan-home.js` set `badge.hidden=true` again; setting `hidden` writes the
  attribute even when it is already there, which woke its own MutationObserver → endless loop. Before, there was
  always at least one to-do, so it never showed. Fix: only change `hidden` when it differs, and the observer ignores
  changes made by bell() itself. Test: `tools/design-tests/bellzero-test.js` (the owner's real day).
- Lesson: never set an attribute inside a MutationObserver's own callback path without checking it changed.

## 76. Market trip: discount, fix a finished shop, WhatsApp suppliers (2026-12-21, APK 418)
- Finish shop / Change shop: "Got a discount? Final price". Every product's price in that shop goes down by the same share
  (`applyFinal` in `www/burhan-trip.js`); the first price stays in `item.listCost`, the discount adds up in `shop.discount`,
  tiny rounding is kept in `shop.adj` so the shop total is exact. Not allowed once any product of the shop is sorted.
- A finished shop can still be fixed: tap a product (not yet sorted) → "Fix price, number or photo"; "Add a product I forgot".
  Sorted products stay locked (they are already in stock).
- WhatsApp button in a shop (its phone, or the saved supplier's phone) and on each supplier's page.
- Old trips have no discount/adj fields and work as before. Test: `tools/design-tests/discount-test.js`.

## 77. Short product numbers and size filter in Sell (2026-12-21, APK 419)
- `www/burhan-codes.js`: every product gets `productCode` (101, 102, …). Old products are numbered oldest first
  (createdAt, then id), so every phone gives the same numbers; new ones get the next number on save (it wraps `window.save`).
  The number is inside the product record, so it syncs through `legacy_data`. Shown as a gold "#104" chip on Sell and Stock cards;
  after adding a product a message says "Write #106 on the box".
- Search: typing 104 or #104 in Sell puts that product first; in Stock it shows only that product.
- Sell: "Size" chips (sizes that still have stock in the chosen group). A product opened while a size is chosen starts on that size.
- Owner chose not to add voice search or photo search (photo search would add about 8 MB and work on the phone). Test: `codes-test.js`.

## 78. Midday cloud backup (2026-12-22, APK 420)
- Besides the first-open-of-the-day automatic backup, the app makes a second automatic backup the first time it is open
  (owner, online) after 1 PM, so the morning's work (trips, money lent, suppliers: records only in backups) is saved the same day.
  `dailyCheck` in the cloud backup script of `www/index.html`; re-checked when the app comes back to the screen and every
  20 minutes after 1 PM until done (`localStorage burhan_bk_midday`). Both are kind 'automatic', so the keep rule (7 days, then weekly, monthly) is unchanged.
- Owner turned down an evening backup: it would hold the same records as the next morning's.

## 79. Sorting: undo, split, skip; camera choice; pull down to close (2026-12-22, APK 421)
- Undo a sort (`unsort` in `www/burhan-trip.js`): restock → the pieces come off the product (and its sizes), cost/price
  go back if the sort changed them, the money goes back (product money movement 'trip_undo', then moved back to POS/Charging/
  Personal if it came from there). New product → the product is deleted (only if not sold or changed) and the money goes back.
  Blocked when some were sold. Restocks sorted before APK 421 on products with sizes cannot be undone (the size split was not kept).
  `item.sorted` now keeps qty, vars, prevCost, prevPrice.
- Split into different styles: one trip product (same price) becomes 2+ products with their own numbers of pieces, each sorted on its own;
  the photo is copied to each. Shop total does not change.
- Skip for now while sorting one by one: the product stays unsorted for later.
- Add product photo: a choice "Take a photo" / "From gallery" (a multi-photo box opens only the gallery on newer Android).
- `www/burhan-sheetdrag.js`: pull any bottom window down by its handle (or title row) to close it; it presses the window's own ✕.
- Test: `tools/design-tests/resort-test.js`.
- APK 422 fixes: pull-down now works from anywhere in a window when it is scrolled to the top (the owner swiped mid-window,
  not on the small handle); it does not close while the window is scrolled down. Sort window: tap the photo to see it big.
  Add product: Sizes and Colours are marked optional; a colour alone is fine (bags); clearer messages.

## 80. Credit sales refused by the cloud; stock went up after each refusal (2026-12-22, APK 423)
- Cause 1 (cloud, fixed at once by migration `20261222160000_debt_payment_short_ids.sql`): a part-payment credit sale makes a debt
  with a deposit payment whose id is a short app id (uid()); `debt_payments.id` is a uuid, so the whole sale batch failed (HTTP 400).
  `burhan_sync_write_record` now turns a non-uuid payment id into a fixed uuid (md5 of business, debt and id).
- Cause 2 (app): after a refused sale, completeSale put the old data back with localStorage.setItem, and the storage journal
  sent that as a new change: products UPDATE "+N stock" (added stock in the cloud for each refusal: bag #146 went 3 → 5),
  plus a sales DELETE that the uploader refuses forever. Fix: `burhanRestoreQuietly` (sync queue setRemoteApplying while restoring).
  The uploader now clears a queued sales DELETE when that sale is not in the cloud (left behind by older apps).
- Suppliers: "Spent" now counts new products bought from the supplier (new_stock payments) as well as restocks.
- Test: `tools/design-tests/refused-sale-test.js` (old code queued products:UPDATE, sales:DELETE, activity_history:DELETE).

## 81. Full cloud check + fix Money lent records (2026-12-22, APK 424)
- Cloud check (owner's order, no data changed): the real app (test copy with 3 real products) made each
  action, and its upload was replayed in the real cloud inside a transaction that was always undone.
  All passed: cash sale with size, part credit + discount, full credit, split, POS, transfer, credit then
  payback, expense from POS, charging day, new product, price edit, restock, delete. Cloud last change
  stayed 4104 afterwards. Tools are private (scratchpad), not in the repo.
- Finding, not changed (ask owner): "Cancel sale" refuses any sale with money paid or debt, so a paid
  sale cannot be undone and there is no return/refund path.
- Money lent History: tap a loan or payback → "Fix this record" / "Delete" (owner only), `www/burhan-lendfix.js`.
  Delete removes the record and its money moves (sourceMoves with refId), so POS/charging/products balances
  are right again. A loan with paybacks, credit used or credit lots must have those fixed first.
  Fix opens the normal form filled in; the old record is replaced only if the new one saves (hidden
  `#mlFixOf` in the form); closing the form changes nothing. A payback can be moved to another loan/person.
  Test: `tools/design-tests/lendfix-test.js` (in run-all).
- Charging reminder moved from 5 PM to 9 PM (owner, APK 424).

## 82. Returns, full-screen photos, customer requests and shop needs (2026-12-22, APK 427)
- Return items or cancel a sale (`www/burhan-return.js`), from the receipt. Owner: part or full return, money back
  from products, POS or charging. Staff: only cancel a whole sale they made (the cloud accepts a staff stock
  return only when the sale is cancelled). Part returns go to the cloud as a plain owner product_write.
- Full-screen product photos (`www/burhan-photoview.js`): Stock card photo, checkout cart thumbnail, the Sell
  product window and the old product info photo. Swipe, double-tap/+ to zoom, Back closes.
- Credit sale / balance: only the customer's name is required now, phone optional.
- Customer requests + Shop needs (`www/burhan-requests.js`), owner only, `db.shopRequests` (phone + daily cloud
  backups; photos phone-only in IndexedDB `burhan_req_photos_v1`). Deposit → products money ('customer_deposit').
  "Sell to customer" opens Sell; checkout takes the deposit off what the customer pays now (sale.paid still counts
  the full price), then 'deposit_used' takes the deposit back out of products money so it is not counted twice.
  Cancel: give all back / part back ('deposit_refund') / keep. Bell + 11 AM reminder (id 7080) for requests
  waiting 3+ days or items here not collected 2+ days. Owner chose phone-only (not shared with staff) for now.
- POS short money: new choice "Miscalculated" (APK 427): take it off today's gain (status 'miscalc', shown in Reports)
  or clean the record (opening lowered by the short; first opening kept in `openingWas`; day not short, gain unchanged).

## 83. Edit everywhere, checkout button, sharing requests, pull-down closes (2026-12-23, APK 428)
- Checkout: the Complete Sale bar was hidden while a box stayed focused after Android closed the keyboard
  (Back/swipe). Now "typing" also ends when the screen grows back (visualViewport). Test: paybar-test.
- Fix this sale (receipt, `BURHAN_RETURN.fix`): cancels the sale through the tested return path, then the same
  items/prices/customer/discount/payment (credit deposit, split) open in checkout. Not for website orders or part-returned sales.
- Credit payments: Fix / Delete per payment (`www/burhan-payfix.js`, owner only). Debt, sale paid/balance and
  products money ('credit_payment_fix') stay in step; the cloud gets the debt's full payment list.
- Money moves and supplier payments: change the amount (`BURHAN_BANK.fixMove/fixPay/openFix`); cancel/delete as before.
- Partner share payments: Fix / Delete open the charging expense edit / delete.
- Requests & needs: "Ask a supplier" (supplier list with phone, or a typed number) and "Share on WhatsApp";
  the photo goes too through the native WhatsApp handoff (BURHAN_ANDROID_SHARE_RECEIPT, JPEG turned to PNG).
- Pull-down on Market trip and Requests & needs closes the whole window, not one step (Back still steps).
- Hide amounts (eye): amounts now show as ₦**** like a bank app (text swapped on screen only, restored when shown; typing boxes never touched; blur removed). Every app opening starts hidden (test browsers with webdriver keep the last choice). Test: hideamt-test.
- After APK 428: "Fix this sale" failed in the cloud with 'Sale item ID conflict': the reopened cart kept the old
  sale's item ids (uuid of sale_items). Now id/sale_id/line_number are removed when the cart is refilled (fixsale-test checks it).
- Requests & needs (and the return / payment-fix windows) did not scroll: their `.bzd-body` inside `.bzk-sheet` had no
  scroll rule. Now it scrolls; Requests is 92vh tall like Market trip. Test: reqscroll-test.

## 84. One eye on each money card (2026-12-23)
- Owner asked for it like OPay: every money card has its own eye. Hiding one card leaves the others showing.
- Each card remembers its choice, also after the app is closed. This REPLACES "every opening starts hidden"
  (section 83). A card never touched starts showing. The floating eye on Home was removed.
- Code: `www/burhan-home.js` ("Hide amounts"), saved in localStorage `burhan_card_eyes`. To give a new kind of card an
  eye, add its class to `CARDS`. Count-up animation (`burhan-polish.js`) skips hidden cards. Test: hideamt-test.
- Amounts outside the cards (product prices, receipts, pop-up windows) are always shown.
- Tests run on 2026-12-23: run-all, except the Back test (esbuild could not be installed in that session).
- Customer WhatsApp messages (receipts, credit statement/reminder/payment notice, order updates, requests, new
  arrivals) now end with the Hub link (`burhanWithHub` in `www/burhan-wa.js`). Not supplier or money-lent messages.

## 85. Doubled credit payment, clean receipt, one eye for the same money (2026-12-23)
- Bug: a part-paid credit sale synced back showed the payment twice (₦5,000 paid showed ₦10,000, nothing owed). The phone's
  payment id is short, the cloud row id is a uuid made from it, and the pull treated them as two payments. Now the pull keeps
  the app's id (`legacy_data.id`), and already doubled phones are repaired quietly (`BURHAN_PAYMENT_REPAIR` in
  `record-sync-processor.js`). Cloud data was right and was not changed. Test: twinpay-test.
- Receipt: number and date no longer repeated; order is Total, Amount paid, Balance to pay. A product with no title shows its category.
- Eyes: POS, Charging, Products, Expenses, Money lent and Credit share one eye between Home, their page and Money
  (`burhan_card_eyes` keys `money|...`). Test: hideamt-test.

## 86. Fix after APK 431: cancelled sale still owing (2026-12-23)
- "Fix this sale" had run while the payment was doubled: it gave back ₦7,000 for ₦3,500 paid, and after the repair the
  cancelled sale showed ₦3,500 owing. The repair now settles cancelled sales (owes nothing) and removes the wrong
  statement lines (fixes only). Recent payments and Payment history leave out money paid at the time of the sale.
- Open question for the owner: "Miscalculated" keeps the short on its day; they expect it to come off the day they
  settle it, not stay on the short day. Not changed yet.
- hideamt-test waits before reload (the test browser could drop the last saved value).

## 87. Miscalculated comes off the day it is settled (2026-12-24, APK 433)
- Before: "Miscalculated" only labelled the short day. The short stayed there and the settle day did not change.
- Now: the short day shows 0 and the short comes off the day it was settled (`miscalcOn`), or the first closed day
  after it. Until then it stays where it is. Same day: no change. Month totals stay the same inside one month.
- One shared function: `posResult` in `index.html` (`posShortResult` is the raw closing - expected). Records marked
  before this use the date they were last changed. Test: `tools/design-tests/posday-test.js`.
