import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('www/index.html', 'utf8');
const syncProcessor = fs.readFileSync('www/record-sync-processor.js', 'utf8');
const saleCompletion = blockAfter(html, 'function completeSale(confirmed=false){', 'function ');
assert.match(saleCompletion, /onclick="document\.getElementById\('saleConfirmModal'\)\.remove\(\)">Cancel/, 'The sale confirmation Cancel control must only dismiss the confirmation.');
assert.match(saleCompletion, /onclick="document\.getElementById\('saleConfirmModal'\)\.remove\(\);completeSale\(true\)">Confirm Sale/, 'Only the explicit Confirm Sale control may continue a sale.');
assert.match(html, /function closeClearCartDialog\(\)\{document\.getElementById\('burhanClearCartDialog'\)\?\.remove\(\);\}/, 'Dismissing the clear-cart prompt must preserve the cart.');
assert.match(html, /function confirmClearSaleCart\(\)[\s\S]*?cart=\[\]/, 'Cart clearing must remain behind its separate explicit confirmation handler.');
const holdSale = blockAfter(html, 'function holdSale(){', 'function renderHeldSales(){');
assert.match(holdSale, /checkout\[id\]=el\.value/, 'Holding a sale must preserve all checkout fields.');
assert.match(holdSale, /items:cart\.map\(x=>\(\{\.\.\.x\}\)\)/, 'Holding a sale must preserve every cart item and its adjustments.');
assert.ok(holdSale.indexOf('if(!save())return;') < holdSale.indexOf('cart=[];'), 'The cart must not clear until the held sale is durably saved.');
assert.match(html, /id="heldSalesPanel"/, 'A dedicated held-sales recovery panel must exist.');
assert.match(html, /function renderHeldSales\(\)/, 'Held sales must be listed with a live count.');
assert.match(html, /function resumeHeldSale\(id\)/, 'Held sales must have a resume action.');
const resumeHeld = blockAfter(html, 'function resumeHeldSale(id){', 'async function deleteHeldSale');
assert.match(resumeHeld, /if\(cart\.length\)return toast/, 'Resuming a held sale must not overwrite an active cart.');
assert.match(resumeHeld, /qty>available/, 'Resuming must check current stock before replacing the cart.');
assert.doesNotMatch(resumeHeld, /\.qty\s*-=/, 'Resuming a held sale must not deduct stock.');
assert.match(resumeHeld, /saleDraftId=String\(held\.sourceDraftId\|\|newSaleDraftId\(\)\)/, 'Resuming must reuse a stable recovery identifier.');
assert.ok(resumeHeld.indexOf('persistSaleDraft()') < resumeHeld.indexOf('db.heldSales=db.heldSales.filter'), 'The active draft must be durably written before the held record is removed.');

assert.match(resumeHeld, /db\.heldSales=db\.heldSales\.filter/, 'A held sale must be removed from the held list only after successful restoration.');
assert.match(html, /function deleteHeldSale\(id\)/, 'Held sales must have a separate delete action.');
const draftRestore = blockAfter(html, 'function restoreSaleDraft(){', 'function cartSubtotal()');
assert.match(draftRestore, /db\.sales\|\|\[\][\s\S]*sourceDraftId===draft\.id/, 'A draft already committed as a sale must not be restored after an interrupted shutdown.');
assert.match(draftRestore, /db\.heldSales\|\|\[\][\s\S]*sourceDraftId===draft\.id/, 'A draft already saved as a held sale must not reappear as a second active cart.');
assert.match(html, /JSON\.stringify\(\{version:1,id:saleDraftId/, 'Every active checkout draft must carry a stable recovery identifier.');
assert.match(saleCompletion, /sourceDraftId:saleDraftId\|\|undefined/, 'Completed sales must record which active draft they consumed.');
assert.ok(saleCompletion.indexOf('localStorage.removeItem(saleDraftStorageKey)') < saleCompletion.indexOf('cart=[];'), 'The committed draft marker must be cleared immediately after the durable sale save.');
assert.match(holdSale, /sourceDraftId:saleDraftId\|\|newSaleDraftId\(\)/, 'Held sales must retain the draft recovery identifier.');

assert.match(html, /showSalesPanel\(which\)[\s\S]*heldSalesPanel[\s\S]*renderHeldSales\(\)/, 'The Sales navigation must open and render the held-sales panel.');

const shell = fs.readFileSync('www/android-shell.js', 'utf8');
const buildWorkflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');
const ownerFinanceWhatsApp = fs.readFileSync('www/owner-finance-whatsapp.js', 'utf8');
new vm.Script(ownerFinanceWhatsApp, { filename: 'www/owner-finance-whatsapp.js' });
assert.ok(html.includes('<script src="owner-finance-whatsapp.js"></script>'), 'Owner finance WhatsApp actions must be loaded after the existing business modules.');
assert.ok(ownerFinanceWhatsApp.includes("window.BURHAN_ACCESS && window.BURHAN_ACCESS.role === 'owner'"), 'Credit and loan WhatsApp actions must be owner-only.');
assert.ok(ownerFinanceWhatsApp.includes('WhatsApp reminder'), 'Owner finance screens must expose manual WhatsApp reminders.');
assert.ok(ownerFinanceWhatsApp.includes('Share filtered history on WhatsApp'), 'Money Lent borrower history must support date-filtered WhatsApp statements.');
assert.ok(ownerFinanceWhatsApp.includes('askToShare('), 'Credit and loan repayments must offer optional WhatsApp payment notices.');
assert.ok(shell.includes('BURHAN_ANDROID_WHATSAPP_TEXT'), 'Android must provide a direct text-only WhatsApp handoff.');
assert.ok(buildWorkflow.includes('public void shareTextToChat(PluginCall call)'), 'The signed Android build must register native direct WhatsApp text sharing.');


function blockAfter(source, marker, nextMarker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Missing source marker: ${marker}`);
  const end = source.indexOf(nextMarker, start + marker.length);
  assert.notEqual(end, -1, `Missing end marker after: ${marker}`);
  return source.slice(start, end);
}

// Parse every inline application script. This catches malformed legacy code
// that a few targeted string checks cannot detect.
let inlineCount = 0;
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  const attrs = match[1] || '';
  const code = match[2] || '';
  if (/\bsrc\s*=/.test(attrs) || !code.trim()) continue;
  if (/type\s*=\s*["'](?:application\/ld\+json|application\/json)["']/i.test(attrs)) continue;
  new vm.Script(code, { filename: `www/index.html:inline-${++inlineCount}` });
}
assert.ok(inlineCount >= 40, `Expected the full inline app script set; parsed only ${inlineCount}`);

const accountReady = blockAfter(shell, 'function onAccountReady(){', 'window.addEventListener(\'burhan-owner-ready\', onAccountReady);');
assert.match(accountReady, /returnRoute='home'/, 'A newly verified account must start at the dashboard.');
assert.match(accountReady, /history\.length=0/, 'Every fresh verification must clear old navigation history, including re-login to the same account.');
assert.doesNotMatch(accountReady, /accountReadyUserId/, 'Fresh-session reset must not depend on the account ID changing.');
assert.doesNotMatch(accountReady, /goToRoute\(|restoreLastRoute|savedStartupRoute|localStorage/, 'Account-ready must not replay a persisted route over the dashboard.');
assert.doesNotMatch(shell, /savedStartupRoute|restoreLastRoute|rememberRoute|burhan_android_last_route_v1/, 'Stale saved-route restoration must be removed from Android startup.');

const showSession = blockAfter(html, 'const showSession = (user, businessName, membership) => {', 'const showSignedOut = () => {');
assert.match(showSession, /showTab\('home'\)/, 'Successful account verification must select the dashboard.');

const resume = blockAfter(shell, "App.addListener('appStateChange'", '});');
assert.match(resume, /lockIfSignedIn\(true\)/, 'Long background returns must use the live in-memory route.');
assert.match(shell, /const route=visibleRoute\(\)\|\|currentRoute/, 'Resume route must be captured from the visible app state.');

const startupLock = blockAfter(shell, 'async function lockIfSignedIn(preserveRoute=false){', 'async function addBiometricSetting(){');
assert.match(startupLock, /let biometricEnabled=false/, 'The restored-session lock must default to password-only access when biometric preferences cannot be read.');
assert.match(startupLock, /catch\(error\)[\s\S]*biometric preference is unavailable[\s\S]*createLockOverlay\(user\.email\|\|\x27\x27,biometricEnabled\)/, 'A biometric-preference storage failure must not skip the account lock.');
assert.ok(startupLock.indexOf('createLockOverlay(user.email||\'\',biometricEnabled)') > startupLock.indexOf('catch(error)'), 'The account lock must be created after the optional biometric preference fallback.');

const unlock = blockAfter(shell, 'async function unlockApp(userId){', 'async function lockIfSignedIn');
assert.ok(unlock.indexOf('await waitForBusinessAccess') < unlock.indexOf('await restoreRouteBeforeUnlock'), 'Business access must be verified before route restoration.');
assert.ok(unlock.indexOf('await restoreRouteBeforeUnlock') < unlock.indexOf("document.body.classList.remove('burhan-lock-active')"), 'The intended route must be selected before releasing the body visibility gate.');
assert.ok(unlock.indexOf("document.body.classList.remove('burhan-lock-active')") < unlock.indexOf('await waitForRouteRendered'), 'The dashboard must be measurable after the lock visibility gate is released.');
assert.ok(unlock.indexOf('await waitForRouteRendered') < unlock.indexOf("document.getElementById('burhanAndroidLock')?.remove()"), 'The lock overlay must remain mounted until dashboard rendering succeeds.');
assert.match(unlock, /catch\(error\)[\s\S]*document\.body\.classList\.add\('burhan-lock-active'\)/, 'A failed dashboard render must restore the secure lock visibility gate.');
assert.match(shell, /function waitForRouteSelection\(/, 'Unlock must wait for the destination route to be selected.');

const backNavigation = blockAfter(shell, 'let suppressRouteHistory=false;', 'function installNavigation() {');
assert.match(backNavigation, /while\(history\.length\)[\s\S]*history\.pop\(\)[\s\S]*goToRoute\(previous\)/, 'Android Back must reverse the most recent screen navigation.');
assert.match(backNavigation, /if\(activeRoute!=='home'\)[\s\S]*goToRoute\('home'\)/, 'An untracked non-dashboard screen must safely return to the dashboard.');
assert.match(backNavigation, /exitPromptOpen[\s\S]*showExitConfirmation\(\)/, 'Android Back on the dashboard must offer to close the app.');
const navigation = blockAfter(shell, 'function installNavigation() {', '// Discreet native connectivity feedback.');
assert.match(navigation, /suppressShowTabHistory=false/, 'Nested router calls must share a history-suppression guard.');
assert.match(navigation, /suppressShowTabHistory=true[\s\S]*originalGo\(id,\.\.\.args\)/, 'BURHAN_LUX navigation must suppress its internal showTab wrapper.');
assert.match(navigation, /history\.push\(before\)/, 'Router navigation must record the previous page for Android Back.');
assert.match(navigation, /if\(after==='home'\)\{\s*history\.length=0/, 'Explicit navigation to Dashboard must clear older route history.');
assert.match(navigation, /Object\.defineProperty\(window,'BURHAN_LUX'/, 'Navigation tracking must attach even if the app router loads after the Android shell.');
assert.match(navigation, /if\(!suppressRouteHistory&&before!==after\)/, 'Only real user route changes must add history entries.');
assert.match(navigation, /finally\{suppressShowTabHistory=previousSuppression;\}/, 'Router suppression must always be restored after router errors.');
const backHandler = blockAfter(shell, 'function navigateBack() {', 'function installNavigation() {');
assert.match(backHandler, /if \(document\.getElementById\('burhanAndroidLock'\)\) return/, 'Android Back must never dismiss the account lock.');
assert.match(backHandler, /if \(closeTopmostOverlay\(\)\) return/, 'Android Back must dismiss the top overlay before changing app routes.');
assert.ok(backHandler.indexOf('closeTopmostOverlay()') < backHandler.indexOf('backToSaleCategories()'), 'Modal dismissal must happen before nested sales navigation.');
assert.match(backHandler, /backToSaleCategories\(\);\s*return;/, 'Record Sale nested categories must be reversed before leaving Sales.');
assert.match(backHandler, /while\(history\.length\)[\s\S]*goToRoute\(previous\)/, 'Back from a normal section must return to its previous screen.');
assert.match(backHandler, /showExitConfirmation\(\)/, 'Back from Dashboard must open the exit confirmation.');
assert.match(shell, /activeRoute==='moneyLent'[\s\S]*moneyTabHistory\.pop\(\)[\s\S]*window\.ML\.tab\(previousMoneyTab\)/, 'Android Back must reverse Money Lent workspace tabs before leaving the section.');
assert.match(shell, /activeRoute==='productOverview'[\s\S]*productTabHistory\.pop\(\)[\s\S]*workspace\.activate\(previousProductTab\)/, 'Android Back must reverse Product workspace actions before leaving the section.');
assert.match(shell, /wrappedLeave=function[\s\S]*suspendedProductTab=before/, 'Leaving Product must preserve the active nested tab for Back restoration.');
assert.match(html, /BURHAN_OPEN_PRODUCT_FEATURE\('sale'\)/, 'More > New Sale must open the active Product workspace controller.');
assert.match(html, /BURHAN_OPEN_PRODUCT_FEATURE\('stock'\)/, 'More > Inventory must reveal Product before opening Stock.');
assert.doesNotMatch(html, /BURHAN_PRODUCT_WORKSPACE_V3\?\.activate\('sale'\)/, 'More > New Sale must not call the obsolete V3 workspace global.');
assert.match(html, /burhanPhotoDbPromise=null;throw error/, 'Failed IndexedDB opens must be retryable instead of permanently poisoning photo saves.');
assert.match(html, /await window\.BURHAN_PHOTO_STORAGE_READY/, 'Product save must wait for photo migration instead of racing it.');
assert.match(html, /productPhotosAreUnchanged\(old,productPhotos,productPhotoOriginals\)/, 'Editing product details without changing images must not rewrite the existing IndexedDB photo records.');
const cloudBackup = blockAfter(html, '<script id="burhan-v4-13-29-cloud-backup">', '</script>');
assert.match(cloudBackup, /lastRows=all\.filter\(r=>r\.backup_kind!=='pre_restore'\)/, 'Unreliable legacy pre-restore cloud copies must not be presented as usable backups.');
assert.doesNotMatch(cloudBackup, /createBackup\('pre_restore'/, 'Cloud restore must not create undersized pre-restore cloud copies.');
assert.match(cloudBackup, /if\(hasExistingBusinessRecords\)/, 'Existing-device cloud restore must retain its local safety-copy protection.');
assert.match(cloudBackup, /window\.exportBackup\(\{safetyCopy:true,silent:true\}\)/, 'Existing-device cloud restore must create a local full-data safety export.');
assert.match(cloudBackup, /confirmation!=='BACKUP SAVED'/, 'Existing-device restore must stop unless the local safety file is confirmed saved.');
assert.match(cloudBackup, /RESTORE EMPTY DEVICE/, 'An empty new device must be able to confirm cloud restore without requiring a nonexistent local safety copy.');
assert.match(cloudBackup, /initializeRestoredSnapshot\(\)/, 'A successful cloud restore must initialize a clean sync baseline.');
assert.match(syncProcessor, /for\(const row of localRows\(d,table\)\)\{\s*const rid=recordId\(table,row\);\s*if\(cloudIds\.has\(rid\)\)continue;\s*\/\/ Activity history is append-only; missing entries are safe INSERTs\.\s*if\(!q\.enqueueOperation\(\{table_name:table,record_id:rid,operation:'INSERT'/, 'Restored baseline must enqueue only records missing from cloud, never blanket-update existing cloud records.');
assert.match(syncProcessor, /for\(const row of \(Array\.isArray\(data\[table\]\)\?data\[table\]:\[\]\)\)mergeCloudRow\(d,table,row\)/, 'Existing cloud records must be merged into the restored local database before syncing.');
assert.match(syncProcessor, /q\.setRemoteApplying\(true\);[\s\S]*?for\(const table of snapshotTables\)[\s\S]*?mergeCloudRow\(d,table,row\)[\s\S]*?window\.save\(\)===false[\s\S]*?finally \{ q\.setRemoteApplying\(false\); \}/, 'Restored cloud baseline merges must never be journaled as local edits.');
assert.match(cloudBackup, /async function verifyBackupSyncReadiness\(\)[\s\S]*?state\.bootstrappedBusinessId!==window\.BURHAN_ACCESS\.businessId[\s\S]*?report\.cloud\?\./, 'Cloud backups must wait for a completed sync baseline and compare local counts against cloud counts.');
assert.match(cloudBackup, /await verifyBackupSyncReadiness\(\)/, 'Manual and automatic cloud backups must both pass the same sync-readiness gate.');
assert.match(cloudBackup, /BURHAN_DB_LOAD_COMPLETE!==true/, 'Cloud restore must verify that local storage completed loading.');
assert.match(cloudBackup, /verifiedSnapshot\.data/, 'Existing-device restore must validate the safety snapshot structure.');
assert.doesNotMatch(cloudBackup, /currentSnapshot\.length<2048/, 'Safety snapshot validity must not depend on an arbitrary byte-size threshold.');
assert.match(cloudBackup, /BURHAN_PHOTO_STORAGE_READY/, 'Cloud backup must wait for product photo storage to finish loading.');
assert.match(cloudBackup, /Backup paused: local business records have not passed the storage-load check/, 'Cloud backup must refuse to run when local storage has not loaded cleanly.');
assert.match(cloudBackup, /Backup paused: this device currently has no loaded business records/, 'Cloud backup must not upload an empty placeholder database.');
assert.match(cloudBackup, /last substantial cloud backup/, 'Automatic backup must protect against a sudden drastic drop in loaded records.');

const overlayCloser = blockAfter(shell, 'function closeTopmostOverlay() {', 'function goToRoute(id) {');
assert.match(overlayCloser, /top\.id === 'saleConfirmModal'[\s\S]*top\.remove\(\)/, 'Back on the sale confirmation overlay must cancel the overlay, not trigger its confirm action.');
assert.doesNotMatch(overlayCloser, /\.querySelector\([^)]*(?:confirm|completeSale|submitSale)/i, 'Overlay dismissal must never invoke a sale-confirmation control.');
assert.match(overlayCloser, /top\.id === 'burhanClearCartDialog'[\s\S]*top\.remove\(\)/, 'Back on the clear-cart confirmation must dismiss the prompt without activating its destructive action.');


const reveal = blockAfter(shell, 'async function showBrandReveal() {', 'const brandRevealPromise=');
assert.match(reveal, /addEventListener\('animationend',onAnimationEnd\)/, 'The branded reveal must wait for its final animation event.');
assert.match(reveal, /event\.animationName==='burhanBrandText'/, 'Only the final brand-text animation may complete the reveal.');
assert.match(reveal, /setTimeout\(finish,6500\)/, 'A bounded fallback must prevent a stuck reveal if WebView skips animationend.');
assert.match(reveal, /if\(reducedMotion\)/, 'Reduced-motion preference must have a short completion path.');
assert.doesNotMatch(reveal, /setTimeout\(resolve,reducedMotion\?950:5200\)/, 'Do not impose the old fixed reveal delay.');

assert.match(shell, /BiometricAuth\.authenticate\(\{reason:'Unlock BURHAN Business Store'/, 'Fingerprint button must launch native biometric verification directly.');
assert.doesNotMatch(shell, /burhanFingerprintAccess|BURHAN Secure Access|fingerprint-security-note/, 'The unnecessary intermediate fingerprint card must be removed.');
assert.match(shell, /function waitForRouteRendered\(/, 'Unlock must wait for the dashboard to finish rendering, not only route selection.');
assert.match(shell, /brandRevealPromise\.then\(layer=>/, 'The branded reveal must complete independently of DOMContentLoaded, authentication and workspace startup.');
assert.match(html, /prelude\.id="burhanAndroidReveal"/, 'The branded reveal cover must be created before the large app document finishes parsing.');
assert.match(reveal, /const layer=existing\|\|document\.createElement\('div'\)/, 'The shell must upgrade the immediate first-frame cover rather than creating a second overlay.');
assert.match(shell, /animation:burhanBrandText \.65s 2\.35s/, 'The startup reveal must complete on a shorter, smoother animation timeline.');
const startupGate = html.match(/<style id="burhan-android-startup-gate">([\s\S]*?)<\/style>/)?.[1] || '';
assert.ok(startupGate, 'The Android first-frame visibility gate must exist in the document head.');
const hiddenSelector = startupGate.match(/(html\.burhan-android-app body>[^{]+)\{visibility:hidden!important\}/)?.[1] || '';
const visibleSelector = startupGate.match(/(html\.burhan-android-app body\.burhan-reveal-complete>[^{]+)\{visibility:visible!important\}/)?.[1] || '';
const lockSelector = startupGate.match(/(html\.burhan-android-app body\.burhan-lock-active>[^{]+)\{visibility:hidden!important\}/)?.[1] || '';
const selectorSpecificity = selector => [
  (selector.match(/#[\w-]+/g) || []).length,
  (selector.match(/\.[\w-]+/g) || []).length
];
const specificityGreater = (a,b) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
assert.ok(hiddenSelector && visibleSelector && lockSelector, 'Startup, reveal-complete and lock-active visibility selectors must all exist.');
assert.ok(!hiddenSelector.includes('#burhanAndroidReveal'), 'The reveal overlay is mounted under <html>, not <body>; it must not inflate the body gate specificity.');
assert.ok(specificityGreater(selectorSpecificity(visibleSelector), selectorSpecificity(hiddenSelector)), 'The reveal-complete selector must outrank the initial hidden selector in the CSS cascade.');
assert.deepEqual(selectorSpecificity(lockSelector), selectorSpecificity(visibleSelector), 'The lock-active selector must have matching specificity to the reveal-complete selector.');
assert.ok(startupGate.indexOf(lockSelector) > startupGate.indexOf(visibleSelector), 'Lock-active must appear after reveal-complete so a secured session remains hidden.');
assert.doesNotMatch(shell, /style\.textContent\s*\+=/, 'The shell must not inject a second, unconditional visibility override that defeats the first-frame gate.');
assert.doesNotMatch(shell, /Promise\.all\(\[\s*brandRevealPromise/, 'A slow auth bootstrap must never hold the app behind a blank startup screen.');
assert.match(html, /<meta content="width=device-width, initial-scale=1, viewport-fit=cover" name="viewport"\/>/, 'Approved viewport metadata must remain unchanged.');
assert.match(shell, /setOverlaysWebView\(\{ overlay: false \}\)/, 'Native Android status-bar mode must remain non-overlay.');
assert.match(shell, /setBackgroundColor\(\{ color: '#FFFFFF' \}\)/, 'Native Android status bar must use a white background for notification contrast.');
assert.match(shell, /StatusBarStyle\.Dark/, 'Native Android status bar must use dark notification icons on white.');
assert.match(html, /html\.burhan-android-app #burhanTopHeader\.burhan-top-header\{[\s\S]*?padding-top:max\(env\(safe-area-inset-top,0px\),24px\)!important;[\s\S]*?min-height:calc\(82px \+ max\(env\(safe-area-inset-top,0px\),24px\)\)!important/, 'Android header must reserve a safe status-bar inset on devices where the native inset is not applied.');
assert.match(html, /html\.burhan-android-app #burhanTopMenu\{\s*top:calc\(82px \+ max\(env\(safe-area-inset-top,0px\),24px\)\)!important/, 'The Android menu must remain aligned below the inset header.');
assert.match(html, /html\.burhan-android-app #saleCategoryTiles\.hidden\{display:none!important\}/, 'The hidden main-category grid must not override the selected subcategory state.');
assert.ok(html.lastIndexOf('id="burhan-android-header-and-sale-spacing-fix"') > html.lastIndexOf('#saleCategoryTiles{'), 'The Android visibility correction must come after the fixed-height category grid rules.');
assert.match(buildWorkflow, /setUseWideViewPort\(true\)/, 'Android WebView must respect the app viewport metadata.');
assert.match(buildWorkflow, /webView\.setBackgroundColor\(Color\.rgb\(6, 29, 43\)\)/, 'Native WebView must paint navy behind the first HTML frame instead of flashing white.');
assert.match(buildWorkflow, /android\.graphics\.Color/, 'Native Android startup background colour must be configured.');
assert.match(buildWorkflow, /setLoadWithOverviewMode\(false\)/, 'Android WebView must not shrink the app to overview mode.');
assert.match(buildWorkflow, /setTextZoom\(100\)/, 'Android WebView text scaling must stay at 100 percent.');
assert.match(buildWorkflow, /params\.width = ViewGroup\.LayoutParams\.MATCH_PARENT[\s\S]*params\.height = ViewGroup\.LayoutParams\.MATCH_PARENT/, 'The Android WebView must fill its available screen bounds.');
assert.match(html, /id="burhan-android-normal-scroll-rule"/, 'The Android scroll handoff rule must remain present.');
assert.match(html, /overscroll-behavior-y:auto!important/, 'Nested Android scrolling must chain to parent containers.');
assert.doesNotMatch(html, /overscroll-behavior(?:-y)?\\s*:\\s*(?:contain|none)/i, 'No nested scroll area may trap gestures.');
assert.doesNotMatch(html, /zoom\s*:\s*0\.90/i, 'Do not reintroduce artificial 90% zoom.');
assert.match(html, /openSaleMainCategory[\s\S]*renderSaleSubcategories/, 'The hierarchical Record Sale category flow must remain present.');

const checkout = blockAfter(html, 'let saleCommitInProgress=false;', 'function resetCheckoutForm(){');
assert.match(checkout, /if\(saleCommitInProgress\)return toast/, 'A second rapid confirmation must not create a duplicate sale.');
assert.match(checkout, /Split payment amounts cannot be negative or invalid/, 'Each split-payment component must be validated independently.');
assert.match(checkout, /splitValues\.reduce\(\(a,v\)=>a\+v,0\)/, 'Split-payment total must use the validated components.');
assert.match(checkout, /Sale discount cannot be negative or exceed the cart subtotal/, 'Checkout must reject invalid overall discounts.');
assert.match(checkout, /beforeDb=JSON\.stringify\(db\)/, 'Checkout must snapshot the full business database before applying a transaction.');
assert.match(checkout, /beforeStored=localStorage\.getItem\(KEY\)/, 'Checkout must retain the last committed local database for rollback.');
assert.match(checkout, /if\(!save\(\)\)throw new Error/, 'A failed persistence result must abort the sale transaction.');
assert.match(checkout, /db=JSON\.parse\(beforeDb\)[\s\S]*localStorage\.setItem\(KEY,beforeStored\)/, 'A failed sale save must restore the in-memory database and committed local data.');
assert.match(checkout, /Your cart and stock have been restored/, 'A failed transaction must report that the cart and stock were preserved.');
assert.match(html, /salePayment[^;]*addEventListener\('change'[\s\S]*?persistSaleDraft\(\)/, 'Changing payment method must persist the updated checkout mode and fields.');
assert.match(html, /renderCart\(\);\s*persistSaleDraft\(\);/, 'Restored checkout fields must be persisted after all values have been restored.');

console.log(`Android source regression checks passed. Parsed ${inlineCount} inline HTML scripts and verified login routing, resume routing, lock ordering, fingerprint UI, viewport, scrolling and sale categories.`);

assert.match(shell, /BURHAN_ANDROID_SHARE_RECEIPT/, 'The Android shell must expose the native receipt-image handoff.');
assert.match(shell, /Filesystem\.writeFile[\s\S]*Directory\.Cache/, 'Receipt images must be staged as real cache files before native sharing.');
assert.match(shell, /WhatsAppReceipt\.shareToChat[\s\S]*phone[\s\S]*fileUri/, 'The native WhatsApp plugin must receive the customer number and receipt image.');
assert.match(shell, /Share\.share[\s\S]*files:\s*\[saved\.uri\]/, 'A generic image-share fallback must remain available.');
assert.match(html, /window\.BURHAN_ANDROID_SHARE_RECEIPT[\s\S]*reader\.readAsDataURL\(blob\)/, 'The generated receipt PNG must be passed to the native Android share bridge.');
assert.match(buildWorkflow, /Native Android receipt-image sharing is not fully connected/, 'The Android build must reject a missing native receipt-share integration.');

assert.match(buildWorkflow, /WhatsAppReceiptPlugin\.class/, 'The Android activity must register the native WhatsApp receipt plugin.');
assert.match(buildWorkflow, /putExtra\("jid", phone \+ "@s\.whatsapp\.net"\)/, 'The native WhatsApp intent must target the customer chat when an existing thread is available.');
assert.match(buildWorkflow, /Intent\.EXTRA_STREAM, contentUri/, 'The native WhatsApp intent must attach the generated receipt image.');
assert.match(html, /phone:burhanWhatsAppNumber\(sale\.phone\)/, 'The receipt image handoff must include the normalized customer number.');

const styleHub = fs.readFileSync('www/style-hub.html', 'utf8');
let styleHubInlineCount = 0;
for (const match of styleHub.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  const attrs = match[1] || '';
  const code = match[2] || '';
  if (/\bsrc\s*=/.test(attrs) || !code.trim()) continue;
  if (/type\s*=\s*["'](?:application\/ld\+json|application\/json)["']/i.test(attrs)) continue;
  new vm.Script(code, { filename: `www/style-hub.html:inline-${++styleHubInlineCount}` });
}
assert.ok(styleHubInlineCount >= 1, 'The customer-facing Style Hub must contain a parseable application script.');
assert.match(styleHub, /const CATALOGUE=URL\+'\/functions\/v1\/public-store-catalogue'/, 'Style Hub must read its catalogue from the deployed public catalogue endpoint.');
assert.match(styleHub, /const ORDER=URL\+'\/functions\/v1\/public-order-create'/, 'Style Hub must submit customer orders through the deployed public order endpoint.');
assert.match(styleHub, /fetch\(CATALOGUE,\{headers:\{'apikey':KEY\},cache:'no-store'/, 'Catalogue refresh must request current cloud data without relying on browser HTTP cache.');
assert.match(styleHub, /fetch\(ORDER,\{method:'POST',headers:headers\(\),body:JSON\.stringify\(payload\)\}/, 'Customer checkout must submit the confirmed order payload to the order endpoint.');
assert.match(styleHub, /function renderCachedCatalogue\(\)/, 'The customer catalogue must retain its bounded offline cache fallback.');
assert.match(styleHub, /function setContactLinks\(whatsappRaw,phoneRaw\)/, 'WhatsApp and phone contacts must be handled as separate settings.');
const normaliseContactSource = styleHub.match(/function normaliseContactNumber\(raw\)\{[\s\S]*?\n\}/)?.[0];
const setContactLinksSource = styleHub.match(/function setContactLinks\(whatsappRaw,phoneRaw\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(normaliseContactSource && setContactLinksSource, 'The actual Style Hub contact helpers must be present for unit checks.');
const contactLinks = {
  whatsappIconLink: { href: '', hidden: true, removeAttribute(name) { delete this[name]; } },
  phoneContactBtn: { href: '', hidden: true, removeAttribute(name) { delete this[name]; } }
};
const contactTestContext = { $: id => contactLinks[id], encodeURIComponent };
vm.runInNewContext('(()=>{' + normaliseContactSource + ';' + setContactLinksSource + ";setContactLinks('08011111111','08022222222');})()", contactTestContext);
assert.equal(contactLinks.whatsappIconLink.href, 'https://wa.me/2348011111111?text=Hello%20BURHAN%20Style%20Hub%2C%20I%20need%20assistance.');
assert.equal(contactLinks.phoneContactBtn.href, 'tel:+2348022222222');
vm.runInNewContext('(()=>{' + normaliseContactSource + ';' + setContactLinksSource + ";setContactLinks('invalid','08033333333');})()", contactTestContext);
assert.equal(contactLinks.whatsappIconLink.href, 'https://wa.me/2348033333333?text=Hello%20BURHAN%20Style%20Hub%2C%20I%20need%20assistance.', 'An invalid WhatsApp-specific value must fall back to the valid contact number.');
assert.equal((styleHub.match(/setContactLinks\(store\.whatsapp_phone,store\.contact_phone\)/g) || []).length, 2, 'Both fresh and cached catalogue loads must use the separate contact fields.');
assert.doesNotMatch(styleHub, /setWhatsAppContact\(store\.contact_phone\)/, 'The WhatsApp link must not silently reuse the phone field when a separate WhatsApp number exists.');
assert.match(html, /window\.BURHAN_ONLINE_STORE=\{load,refresh:load,openOrders:async\(\)=>\{await load\(\);setTab\('orders'\)/, 'The owner app must expose the customer-order workspace.');
assert.match(html, /complete_public_online_order_sale/, 'The owner app must complete customer orders through the transactional sale RPC.');
assert.match(html, /function setupOrderRealtime\(\)/, 'The owner app must subscribe to live customer-order notifications.');
const photoManagerSource = html.match(/function prepareProductPhoto\(file\)\{[\s\S]*?\n\}\nconst productPhotoInput/);
assert.ok(photoManagerSource, 'The new automatic product-photo manager must be present.');
const photoProcessor = photoManagerSource[0];
assert.match(photoProcessor, /new FileReader\(\)/, 'Product photos must be decoded locally without a server upload dependency.');
assert.match(photoProcessor, /new Image\(\)/, 'Selected files must be decoded before being stored.');
assert.match(photoProcessor, /maxSide=640/, 'Product images must use 640px automatic resizing for storage-safe dimensions.');
assert.match(photoProcessor, /toDataURL\('image\/jpeg',0\.72\)/, 'Product images must be optimized as JPEGs before being stored.');
assert.match(photoProcessor, /file\.size>15\*1024\*1024/, 'Oversized source files must be rejected before decoding.');
assert.match(photoProcessor, /processor\.width=1;processor\.height=1/, 'Temporary image-processing memory must be released after optimization.');
assert.match(photoProcessor, /context\.drawImage\(img,0,0,width,height\)/, 'The selected photo must be rendered into the optimized image.');
assert.doesNotMatch(html, /<canvas\b|burhanPhotoAdjustCanvas|burhanPhotoAdjustOverlay|openPhotoAdjustment|adjustProductImage/, 'The old visible canvas adjustment system must be completely removed.');
assert.match(html, /document\.createElement\('canvas'\)/, 'A temporary off-screen processor may be used only for image compression.');
assert.match(html, /Array\.from\(\{length:4\}/, 'The product form must display four clear photo slots.');
assert.match(html, /function moveProductPhoto\(i,d\)/, 'Users must be able to reorder photos and choose the cover image.');
assert.match(html, /function removeProductPhoto\(i\)/, 'Users must be able to remove individual product photos.');
assert.match(html, /const slots=4-productPhotos\.length/, 'The uploader must enforce the four-photo product limit.');
assert.match(html, /input\.disabled=true/, 'The photo picker must prevent overlapping selections while images are processing.');
assert.match(html, /old\.photos=\[\.\.\.productPhotos\];old\.photosOriginal=\[\.\.\.productPhotoOriginals\];old\.photo=productPhotos\[0\]\|\|''/, 'Editing a product must retain its photo gallery and legacy cover before safe persistence.');
assert.match(html, /photos:\[\.\.\.productPhotos\]/, 'New products must save their photo gallery.');
assert.match(html, /BURHAN_PHOTO_DB_NAME='burhan_product_photo_assets_v1'/, 'Product images must be stored separately in IndexedDB rather than the localStorage business database.');
assert.match(html, /burhanPersistProductPhotos\(product,productPhotos,productPhotoOriginals\)/, 'New and edited products must persist selected photos and recoverable originals before committing details.');
assert.match(html, /function burhanStripPhotoPayloads\(value\)/, 'Large photo payloads must be recursively excluded from localStorage persistence.');
assert.match(html, /burhanHydrateProductPhotos\(\)/, 'Product photos must be restored from IndexedDB when business data is loaded.');
assert.match(html, /localStorage\.setItem\(KEY,JSON\.stringify\(compact\)\)/, 'Product saves must persist a compact business database.');
assert.match(html, /function burhanStripPhotoPayloads\(value\)/, 'Photo payloads nested in sales and held sales must also be removed from localStorage.');
assert.match(html, /delete value\.photo;delete value\.photos;delete value\.photosOriginal/, 'The compact serializer must recursively remove duplicated image data from all business records.');
assert.match(html, /photoOriginalKeys/, 'Original-photo recovery must survive app restarts through IndexedDB keys.');
assert.doesNotMatch(html, /if\(window\.BURHAN_PHOTO_STORAGE_READY_DONE===false\)\{toast\('Product photo storage is still preparing or unavailable/, 'Temporary photo-cache failure must not block unrelated business saves.');
assert.match(html, /const photosUnchanged=!!old&&\(productPhotosAreUnchanged\(old,productPhotos,productPhotoOriginals\)\|\|[\s\S]*?const photoStorageNeeded=productPhotos\.length>0\|\|productPhotoOriginals\.length>0;[\s\S]*?if\(!photosUnchanged&&photoStorageNeeded&&window\.BURHAN_PHOTO_STORAGE_READY_DONE===false/, 'Only actual photo changes may be blocked by unavailable photo storage, while existing photo references remain protected.');
assert.match(html, /const originalsComparable=storedOriginals\.length===0\|\|JSON\.stringify\(storedOriginals\)===JSON\.stringify\(originals\)/, 'A missing optional original-photo cache must not force an unnecessary rewrite of unchanged product photos.');
assert.match(html, /else if\(!old\|\|productPhotos\.length\)\{product\.photos=\[\.\.\.productPhotos\];product\.photo=productPhotos\[0\]\|\|'';\}/, 'Metadata-only edits must preserve photo keys when photo hydration is temporarily unavailable.');
assert.match(html, /catch\(productSaveError\)[\s\S]*Product could not be saved/, 'Unexpected product save errors must be caught and reported.');
assert.match(shell, /const wrapMoneyLent=\(manager\)=>\{[\s\S]*manager\.tab=wrappedTab/, 'Money Lent tab history must wrap the actual ML.tab API.');
assert.match(shell, /manager\.activeTab=after/, 'Money Lent navigation must maintain an explicit active-tab state for Back.');
assert.match(shell, /try\{window\.ML\.tab\(previousMoneyTab\);\}finally\{suppressRouteHistory=false;\}/, 'A Back-driven Money Lent tab restore must not create a new forward-history entry.');
assert.match(shell, /const activeMoneyTab=window\.ML\?\.activeTab\|\|document\.querySelector/, 'Money Lent Back must read the active tab from its manager.');
assert.match(html, /const productSaveSnapshot=JSON\.stringify\(db\)/, 'Product registration and edits must snapshot existing records before attempting photo persistence.');
assert.match(html, /if\(!save\(\)\)\{db=JSON\.parse\(productSaveSnapshot\);return;\}/, 'A failed product save must roll back in-memory changes without clearing the form.');

const persistenceGuard = blockAfter(html, '<script id="burhan-v478-persistence-reliability">\n', '</script>').replace(/^<script[^>]*>\s*/, '');
assert.match(persistenceGuard, /candidate=JSON\.stringify\(burhanStripPhotoPayloads\(JSON\.parse\(JSON\.stringify\(db\)\)\)\)/, 'Save verification must compare the compact representation actually written to LocalStorage, not the in-memory image payloads.');
assert.match(html, /if\(!photosUnchanged&&photoStorageNeeded\)await burhanPersistProductPhotos\(product,productPhotos,productPhotoOriginals\)/, 'IndexedDB must only be required when a product photo is actually being changed or added.');
assert.match(html, /else if\(!photosUnchanged&&!photoStorageNeeded\)\{product\.photoKeys=\[\];product\.photoOriginalKeys=\[\];product\.photos=\[\];product\.photosOriginal=\[\];product\.photo='';\}/, 'Removing all photos or saving a product without photos must clear photo references without opening IndexedDB.');
assert.match(html, /const hasPhotoRecords=products\.some\(/, 'Photo migration must not open IndexedDB when the business has no photo records.');

const photoStripSource = blockAfter(html, 'function burhanStripPhotoPayloads(value){', '\nasync function burhanHydrateProductPhotos()');
const photoPayload = 'data:image/jpeg;base64,AAECAwQ=';
const verificationDb = {
  products: [{ id: 'photo-product', name: 'Test shoe', photo: photoPayload, photos: [photoPayload], photosOriginal: [photoPayload], photoKeys: ['photo-product:0'], photoOriginalKeys: ['photo-product:original:0'] }],
  sales: [{ id: 'sale-1', items: [{ photo: photoPayload, photos: [photoPayload] }] }]
};
const verificationStore = new Map();
const verificationStorage = {
  getItem(key) { return verificationStore.has(key) ? verificationStore.get(key) : null; },
  setItem(key, value) { verificationStore.set(key, String(value)); }
};
const verificationContext = {
  db: verificationDb,
  KEY: 'burhan_business_build1',
  localStorage: verificationStorage,
  console: { error() {}, warn() {} },
  window: {}
};
const previousSaveHarness = "window.save=function(){const compact=burhanStripPhotoPayloads(JSON.parse(JSON.stringify(db)));localStorage.setItem(KEY,JSON.stringify(compact));return true;};";
vm.runInNewContext(photoStripSource + '\n' + previousSaveHarness + '\n' + persistenceGuard, verificationContext);
assert.equal(verificationContext.window.save(), true, 'A save containing hydrated product images must pass the real persistence verification wrapper.');
const verifiedCompactDb = JSON.parse(verificationStore.get('burhan_business_build1'));
assert.equal(verifiedCompactDb.products[0].photo, undefined, 'The compact saved product must not duplicate the image payload.');
assert.equal(verifiedCompactDb.products[0].photos, undefined, 'The compact saved product must not duplicate the photo gallery payload.');
assert.deepEqual(verifiedCompactDb.products[0].photoKeys, ['photo-product:0'], 'The durable IndexedDB photo references must remain in the compact saved product.');
assert.equal(verifiedCompactDb.sales[0].items[0].photo, undefined, 'Nested sale image payloads must also be removed consistently.');
console.log('Product persistence verification passed with hydrated image payloads and compact LocalStorage records.');


assert.match(html, /function getPhotos\(p\)/, 'Existing single-photo product records must remain compatible.');
assert.match(html, /function showProductGallery\(\)/, 'The existing product photo viewer must remain available.');
assert.match(html, /galleryTouchArea[\s\S]*pointerdown[\s\S]*pointermove/, 'The product photo gallery must retain touch navigation.');
assert.match(html, /id="photoGalleryHint"/, 'The product form must explain automatic photo optimization.');
assert.match(html, /function openProductPhotoEditor\(index\)/, 'Each selected product photo must have a dedicated editor.');
assert.match(html, /onclick="openProductPhotoEditor\('\+i\+'\)"|onclick="openProductPhotoEditor\(\+i\+\)"/, 'Photo slots must expose the editor action.');
assert.match(html, /active\.size>=2[\s\S]*pinchStart[\s\S]*distance/, 'The product photo editor must support two-finger pinch zoom.');
assert.match(html, /pointerdown[\s\S]*pointermove[\s\S]*offsetX=dragStart\.x[\s\S]*offsetY=dragStart\.y/, 'The product photo editor must support dragging to reposition.');
assert.match(html, /burhanPhotoFit[\s\S]*Fit[\s\S]*burhanPhotoFill[\s\S]*Fill/, 'The photo editor must provide separate Fit and Fill controls.');
assert.match(html, /Math\.min\(side\/image\.naturalWidth,side\/image\.naturalHeight\)/, 'The editor must initially show the complete original photo without forced cropping.');
assert.match(html, /burhanPhotoRestore[\s\S]*Restore original/, 'Previously edited photos must provide a restore-original action.');
assert.match(html, /productPhotoOriginals\[index\]=source/, 'Applying edits must retain the original photo for recovery.');
assert.match(html, /if\(!changed\)[\s\S]*No changes made\. Original photo kept/, 'Applying without changes must preserve the source image.');
assert.match(html, /canvas\.width=640;canvas\.height=640[\s\S]*ctx\.drawImage\(image[\s\S]*toDataURL\('image\/jpeg',0\.84\)/, 'Applying edits must create an optimized square crop.');
assert.match(html, /productPhotos\[index\]=edited[\s\S]*renderPhotoEditor\(\)/, 'Applying edits must update the selected photo preview without changing other photos.');
assert.doesNotMatch(html, /<canvas\b/i, 'The photo editor must use a programmatic canvas, not a visible canvas element.');


const cloudRestoreSource = blockAfter(html, 'async function restoreCloud(id){', ' async function refresh(){');
assert.ok(cloudRestoreSource.indexOf('await burhanHydrateProductPhotos()') > cloudRestoreSource.indexOf('db=next;'),
  'Cloud restore must persist restored photo bytes into IndexedDB after selecting the backup database.');
assert.ok(cloudRestoreSource.indexOf('await burhanHydrateProductPhotos()') < cloudRestoreSource.indexOf("typeof save==='function'&&save()!==false"),
  'Cloud restore must persist photo bytes before compact save strips in-memory image payloads.');
assert.match(cloudRestoreSource, /catch\(photoError\)[\s\S]*db=previous[\s\S]*Product photos could not be safely prepared/,
  'A failed cloud photo migration must roll back the in-memory restore instead of silently losing images.');
assert.match(html, /photos=await Promise\.all\(product\.photoKeys\.map\(key=>burhanPhotoDbRead\(database,key\)\)\);[\s\S]*photos\.some\(photo=>typeof photo!=='string'\|\|!photo\.startsWith\('data:image\/'\)\)/,
  'A missing IndexedDB photo must be reported as an integrity failure, not silently filtered into an empty gallery.');

const restoredProductMergeSource = blockAfter(syncProcessor, 'const mergeRestoredProduct = (d,row) => {', '  async function completeCloudAggregate');
const mergeRestoredProduct = new Function('clone','idText','productLocal','mergeCloudRow',
  restoredProductMergeSource + '\nreturn mergeRestoredProduct;')(
  value=>JSON.parse(JSON.stringify(value)),
  value=>String(value??''),
  row=>({...row,id:row.id,price:Number(row.price)||0,cost:Number(row.cost)||0,qty:Number(row.qty)||0,variants:Array.isArray(row.variants)?row.variants:[]}),
  (data,table,row)=>{data.products.push({...row});}
);
const restoredProduct={id:'restore-price-test',name:'Restored shoe',price:9500,cost:5000,qty:12,
  photo:'data:image/jpeg;base64,AAECAwQ=',photos:['data:image/jpeg;base64,AAECAwQ='],
  photoKeys:['restore-price-test:0'],photoRevision:'backup-revision',
  variants:[{id:'v1',label:'Black · 42',qty:6}]};
const restoredDb={products:[restoredProduct]};
mergeRestoredProduct(restoredDb,{id:'restore-price-test',name:'Cloud shoe',price:0,cost:0,qty:7,variants:[{id:'v1',label:'Black · 42',qty:3}]});
assert.equal(restoredDb.products[0].price,9500,'A stale zero cloud price must not erase the restored selling price.');
assert.equal(restoredDb.products[0].cost,5000,'A stale zero cloud cost must not erase the restored product cost.');
assert.equal(restoredDb.products[0].qty,7,'Cloud stock quantity must still be applied to the restored product.');
assert.deepEqual(restoredDb.products[0].photoKeys,['restore-price-test:0'],'The restored IndexedDB photo references must survive cloud baseline merging.');
assert.equal(restoredDb.products[0].photoRevision,'backup-revision','The restored photo revision must survive cloud baseline merging.');
assert.equal(restoredDb.products[0].variants[0].qty,3,'Cloud variant stock must be applied without discarding the restored variant definition.');
const cloudOnlyDb={products:[]};
mergeRestoredProduct(cloudOnlyDb,{id:'cloud-only',name:'Cloud-only shoe',price:6000,cost:2500,qty:4,variants:[]});
assert.equal(cloudOnlyDb.products[0].price,6000,'A cloud-only product must still be imported with its cloud selling price.');
console.log('Cloud restore regression checks passed: photo bytes are persisted before compact save, missing photo keys fail safely, and restored product prices/photos survive cloud baseline merging.');

console.log('Product photo manager checks passed: four photo slots, automatic JPEG optimization, pinch zoom, drag reposition, square crop, reorder/remove, legacy data compatibility and swipe gallery.');
const coreBusinessFunctions = [
  'editProduct','restock','renderStock',
  'savePOSRecord','renderPOSHistory',
  'saveChargingRecord','renderChargingHistory',
  'showDebtBook','saveRepayment',
  'saveExpense','renderExpenses',
  'renderDailySummary','renderPhase6Report','renderDashboard',
  'exportBackup','restoreBackup','createBackup','restoreCloud'
];
for (const name of coreBusinessFunctions) {
  assert.ok(styleHub.length > 0 && (html.includes(`function ${name}(`) || html.includes(`async function ${name}(`)),
    `The existing business workflow function ${name} must remain present.`);
}
assert.match(html, /function save\(\)/, 'The core local data persistence function must remain present.');
assert.match(html, /if\(!_saveBase\(\)\)return false/, 'The account-aware save wrapper must propagate local persistence failures and keep product forms intact.');

assert.match(shell, /history\.push\(before\)/, 'Android navigation must remember the previous screen for Back.');
assert.match(shell, /while\(history\.length\)[\s\S]*goToRoute\(previous\)/, 'Android Back must return to the previous visited screen.');
assert.match(shell, /if\(activeRoute!=='home'\)[\s\S]*goToRoute\('home'\)/, 'Only an untracked screen may fall back to the dashboard before app exit.');
assert.doesNotMatch(shell, /history\.length=0;\s*currentRoute = after/, 'Normal navigation must not erase the Back stack.');
assert.match(shell, /if\(activeRoute!=='home'\)[\s\S]*showExitConfirmation/, 'The exit confirmation must be reachable from the dashboard root.');
console.log(`Business workflow regression checks passed for ${coreBusinessFunctions.length} existing inventory, POS, charging, debt, expense, report and backup functions.`);
console.log(`Style Hub regression checks passed. Parsed ${styleHubInlineCount} inline scripts and verified cloud catalogue, order submission, contact settings and owner order handling.`);

const activePrice = blockAfter(html, 'function activePrice(p){', 'function updateExpectedProfit(){');
assert.match(activePrice, /promoText===\x27\x27\?NaN:Number\(promoText\)/, 'An empty promo field must never override a real selling price with zero.');
assert.match(activePrice, /Number\.isFinite\(promoValue\)/, 'Only a valid numeric promotion may override the normal selling price.');
assert.match(activePrice, /return Number\.isFinite\(basePrice\)[\s\S]*basePrice:0/, 'The normal selling price must be the fallback when no valid promotion exists.');
const addToCart = blockAfter(html, 'function addVariantToCart(id,variantId){', 'function cartSubtotal(){');
assert.match(addToCart, /photo:getPhotos\(p\)\[0\]/, 'Cart items must use the canonical product photo resolver, including IndexedDB-hydrated photos.');
assert.match(addToCart, /unitPrice:activePrice\(p\)/, 'Cart items must use the validated active selling price.');
const restoreDraft = blockAfter(html, 'function restoreSaleDraft(){', 'function activePrice(p){');
assert.match(restoreDraft, /photo:getPhotos\(product\)\[0\]/, 'Restored sale drafts must recover the product photo from the canonical product record.');
assert.match(restoreDraft, /unitPrice:restoredPrice/, 'A stale zero-priced sale draft must recover the current valid product selling price.');
assert.match(html, /function renderCart\(\)\{[^]*?if\(!item\.photo\)item\.photo=getPhotos\(product\)\[0\]/, 'Cart rendering must backfill photos from the product record.');
assert.match(html, /function renderCart\(\)\{[^]*?if\(!\(Number\(item\.unitPrice\)>0\)\)/, 'Cart rendering must repair stale zero prices from the current product price.');
assert.doesNotMatch(syncProcessor, /function installResetButton\(/, 'The broken floating reset control must not be installed.');
assert.doesNotMatch(syncProcessor, /burhanResetSyncBaselineButton/, 'The obsolete floating reset control must be removed from the sync UI.');


const automaticSync = blockAfter(syncProcessor, 'async function runAutomaticSync(){', 'window.addEventListener(\'burhan-local-sync-change\'');
assert.match(automaticSync, /run\(\{allowUpload:true,allowSafeProductUploadsWithConflicts:true\}\)/,
  'Automatic sync must bootstrap new owner/staff devices and upload permitted queued changes without a manual first-run gate.');
assert.doesNotMatch(automaticSync, /bootstrappedBusinessId!==a\.businessId[\s\S]*?return;/,
  'Automatic sync must not remain permanently idle on a newly signed-in device that has not bootstrapped yet.');
const syncButton = blockAfter(syncProcessor, 'function installButton(){', 'window.addEventListener(\'burhan-owner-ready\',installButton);');
assert.match(syncButton, /button\.textContent='Sync Now'/, 'The manual sync action must be a simple Sync Now action, not a conflict-review workflow.');
assert.match(syncButton, /run\(\{allowUpload:true,allowSafeProductUploadsWithConflicts:true\}\)/,
  'Manual sync must perform bootstrap, pull and permitted upload in one normal pass.');
assert.doesNotMatch(syncButton, /await preview\(\)|showSyncReview\(/,
  'Normal syncing must not require the user to inspect a preview or approve an ordinary sync comparison.');
