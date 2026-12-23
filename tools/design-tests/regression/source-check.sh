python - <<'PY'
from pathlib import Path
html = Path("www/index.html").read_text()
shell = Path("www/android-shell.js").read_text()
if "zoom: 0.90" in html:
    raise SystemExit("Android 90% zoom remains in source.")
if html.index("android-shell.bundle.js") > html.index("<body"):
    raise SystemExit("Android startup shell must load in the document head.")
if "brandRevealPromise" not in shell or "waitForBusinessAccess" not in shell or "BiometricAuth.authenticate({reason:'Unlock BURHAN Business Store'" not in shell:
    raise SystemExit("Coordinated Android startup and direct native fingerprint unlock are missing.")
if "waitForRouteSelection" not in shell or "restoreRouteBeforeUnlock" not in shell:
    raise SystemExit("Dashboard route restoration must be verified before the security layer is removed.")
if "BiometricAuth.authenticate({reason:'Unlock BURHAN Business Store'" not in shell or "burhanFingerprintAccess" in shell:
    raise SystemExit("Direct native fingerprint unlock must be present without the intermediate card.")
if "function waitForRouteRendered(" not in shell or "brandRevealPromise.then(layer=>" not in shell:
    raise SystemExit("Android startup must not block on auth readiness and must wait for a rendered dashboard.")
if 'id="burhan-android-normal-scroll-rule"' not in html:
    raise SystemExit("The Android BURHAN Normal Scroll Rule is missing.")
if "waitForRouteSelection" not in shell or "restoreRouteBeforeUnlock" not in shell:
    raise SystemExit("Dashboard route restoration must be verified before the security layer is removed.")

if "addEventListener('animationend',onAnimationEnd)" not in shell or "setTimeout(finish,Math.max(300,4500-(Date.now()-t0)))" not in shell:
    raise SystemExit("The branded reveal must finish on its final animation event with a bounded fallback.")
if "openSaleMainCategory" not in html or "renderSaleSubcategories" not in html:
    raise SystemExit("Hierarchical main-category and subcategory sale selection is missing.")
if "saleProductsArea" not in shell or "backToSaleCategories" not in shell:
    raise SystemExit("Android Back must return through the nested Record Sale category flow before leaving Sales.")
if '<script src="android-shell.bundle.js"></script>' not in html:
    raise SystemExit("Bundled Android shell script is not loaded.")
package = Path("package.json").read_text()
if "burhanAndroidBackInstalled" not in shell or "closeTopmostOverlay" not in shell or "visibleRoute()" not in shell or "window.BURHAN_LUX.go" not in shell or "burhanQuickAdd" not in shell:
    raise SystemExit("Android Back must track the visible BURHAN router and dismiss app overlays.")
if "@capacitor/network" not in package or "setupNetworkIndicator" not in shell:
    raise SystemExit("Native network feedback is not fully configured.")
if "Suggestions appear as you type" in html:
    raise SystemExit("Obsolete variation helper text remains in the product editor.")
photo_checks = Path("scripts/check-android-startup.mjs").read_text()
if "new automatic product-photo manager" not in photo_checks or "four clear photo slots" not in photo_checks or "640px" not in photo_checks or "old visible canvas adjustment system" not in photo_checks or "two-finger pinch zoom" not in photo_checks or "dragging to reposition" not in photo_checks or "optimized square crop" not in photo_checks:
    raise SystemExit("New four-photo manager and pinch/drag editor regression checks are missing.")
if "@capacitor/status-bar" not in package or "setOverlaysWebView({ overlay: false })" not in shell or "StatusBar.setBackgroundColor" not in shell or "StatusBarStyle.Dark" not in shell or "'#FFFFFF'" not in shell:
    raise SystemExit("Native status-bar separation is missing.")
if "function burhanWhatsAppNumber" not in html or "https://wa.me/" not in html or "function shareReceiptImage" not in html or "Send via WhatsApp" not in html:
    raise SystemExit("WhatsApp receipt handoff or separate image sharing is missing.")
if "@capacitor/filesystem" not in package or "@capacitor/share" not in package or "BURHAN_ANDROID_SHARE_RECEIPT" not in shell or "Filesystem.writeFile" not in shell or "Share.share" not in shell or "BURHAN_ANDROID_SHARE_RECEIPT" not in html:
    raise SystemExit("Native Android receipt-image sharing is not fully connected.")
if "document.addEventListener('focusin'" not in html or "el.setSelectionRange(0,el.value.length)" not in html:
    raise SystemExit("Default-zero replacement behaviour is missing from numeric fields.")
print("Source checks passed: viewport zoom, instant branded reveal, Android shell, dark status-bar icons on white, dashboard-root Back navigation, WhatsApp receipt handoff, network feedback, variation layout, product images and numeric entry.")
