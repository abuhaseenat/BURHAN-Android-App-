# BURHAN Business Store — Complete Android Improvement & Release Plan

Branch: `android-experience-complete`
Scope: Android wrapper and Android-only experience. Preserve the approved BURHAN HTML app, its data model, browser appearance, and all working business features.

## Non-negotiable safeguards
- Work on this branch; do not replace `main` or the user's installed app during development.
- Treat the approved HTML app and existing business data as the source of truth.
- Keep Android-specific changes Android-scoped wherever possible; browser presentation and behaviour must remain unchanged.
- Do not introduce an arbitrary zoom percentage or enlarge the page to compensate for an incorrect WebView viewport.
- Do not ship a new APK until the release gates and user device checks pass.
- Never store account passwords, recovery codes, or biometric secrets in localStorage or source code.
- App updates must preserve business records, settings, and valid login sessions.
- Preserve the BURHAN Normal Scroll Rule in every scrollable region.

## Complete improvement plan (agreed priorities)

| Priority | Improvement | Required outcome |
|---|---|---|
| 1 | Full-screen display | Correct WebView viewport, original browser-like scale, safe areas, status/navigation bar spacing and bottom navigation. |
| 2 | App security | Existing account-password authentication, optional native fingerprint unlock, password recovery and sensible automatic locking. |
| 3 | Opening animation | Branded BURHAN logo reveal, subtle light effects and smooth transition without delaying the dashboard. |
| 4 | App icon | Balanced launcher icon with proper Android safe padding and no logo distortion/cropping. |
| 5 | Performance | Fast startup, responsive navigation and no animation-related delay or sluggishness. |
| 6 | Reliability | Verify scrolling, keyboard display, page transitions, login persistence and app reopening. |
| 7 | Fast app restoration | Return to the last appropriate screen without unnecessary loading or losing unfinished work. |
| 8 | Network indicator | Discreet offline/online and connection-restored feedback. |
| 9 | Keyboard adjustment | Keep active inputs, forms and action buttons visible when the Android keyboard opens. |
| 10 | Confirmation feedback | Consistent, clear feedback for successful saves, deletions and completed actions. |
| 11 | Update-safe data | App updates must not erase business records, settings or login information. |
| 12 | Smooth scrolling | Apply the BURHAN Normal Scroll Rule everywhere; inner scroll must hand off naturally to the outer page. |
| 13 | WhatsApp receipts | Open WhatsApp for the registered customer number with the prepared receipt; the user reviews it and taps Send. |

## Implementation workstreams

### 1. Full-screen WebView and original scale
- Inspect the packaged HTML viewport metadata and Android-only CSS.
- Remove any stale Android-only 90% zoom rule.
- Audit WebView sizing, device density, edge-to-edge configuration, status/navigation bars, display cutouts and safe-area insets together.
- Preserve the same apparent text, button, card and product-image scale as the approved browser HTML. Do not use artificial enlargement.
- Verify dashboard, bottom navigation, dialogs, product screens, forms, portrait layout and keyboard open/close.
- Confirm that the browser version remains visually unchanged.

### 2. Account security
- Reuse the existing Supabase account email/password authentication.
- Keep optional native fingerprint unlock as a convenience layer, never as a replacement for Supabase identity.
- Keep password fallback available.
- Verify that biometric enablement follows successful account sign-in.
- Complete owner password recovery, Android cold-start and warm-start deep links, Supabase redirect allow-list and real recovery email testing.
- Verify automatic lock after the agreed background/inactivity period and safe sign-out/session restoration.
- Never store account passwords or recovery secrets locally.

### 3. Opening animation and performance
- Retain the selected Option C: premium navy base, restrained orange/gold sweep and accurate BURHAN logo reveal.
- Avoid a blank/white flash between native launch splash and the in-app reveal.
- Keep the animation short; the dashboard must become usable promptly.
- Do not replay the full reveal on every brief app resume.
- Respect reduced-motion preferences and check startup/navigation responsiveness on the target phone.

### 4. Launcher icon
- Preserve logo proportions and transparency.
- Generate legacy and adaptive icons with Android-safe margins.
- Preview at normal launcher sizes with circular and squircle masks.

### 5. Navigation and fast restoration
- Android Back should close the topmost dialog, sheet, modal or nested panel first, then return through previous app sections.
- At the dashboard root, request explicit confirmation before exiting.
- Avoid duplicate history entries and navigation loops.
- Restore the last appropriate section after returning from WhatsApp, the camera/gallery, keyboard, or a temporary external activity.
- Do not discard unfinished forms or checkout state without a clear reason.

### 6. Network, keyboard and feedback
- Add a discreet online/offline indicator and notify when connectivity returns.
- Keep the active form field and relevant action buttons visible when the keyboard opens.
- Provide consistent success/error/confirmation feedback without intrusive popups.
- Ensure network loss does not silently discard entered data.

### 7. Reliability, data safety and scrolling
- Verify app resume, external activity return, session persistence and reopening.
- Verify updates preserve business records, preferences and login state.
- Apply the BURHAN Normal Scroll Rule to every scrollable area: never trap inner scrolling; continued finger movement at the inner list's top/bottom must naturally scroll the outer page.
- Test long lists, product grids, dialogs, checkout and settings.
- Do not alter existing business calculations or working features as part of Android-only changes.

### 8. WhatsApp receipt handoff
- Use the existing receipt data and registered customer WhatsApp number.
- Prepare the receipt message and open the correct WhatsApp conversation.
- The user must be able to review and tap Send. Do not claim silent automatic sending; WhatsApp requires the user's confirmation for this handoff.
- Verify formatting, customer number handling, missing WhatsApp/account cases and return-to-app behaviour.

## Release gates
1. Static review of the actual packaged HTML, shell JavaScript, viewport/CSS, Android config, manifest, plugins and icon assets.
2. Build and inspect a test APK; verify package ID, version, signing certificate and signature.
3. Compare Android full-screen display and apparent scale against the approved browser HTML on the target Android phone.
4. Test login, session restoration, password recovery email/deep-link/reset, fingerprint enable/disable/fallback, automatic lock and sign-out.
5. Test Back navigation across main sections, nested panels, dialogs and dashboard exit.
6. Test animation duration, startup speed, app restoration, network indicator, keyboard adjustment and confirmation feedback.
7. Test scrolling and the BURHAN Normal Scroll Rule across all relevant screens.
8. Regress core business flows without changing their logic: inventory, product photos, categories, sales/cart/checkout, debts, POS, charging, reports, history, staff access, website/catalog/orders, receipts and backup.
9. Test WhatsApp receipt handoff and return to the app.
10. Only after all gates pass, provide one signed APK for user installation and a concise device-test checklist.

## Current implementation status (2026-12-01)
- Android Capacitor wrapper and signed-release workflow exist on this branch.
- Option C branded reveal is implemented in the Android shell.
- Launcher icon safe-margin update is implemented.
- Capacitor App and biometric plugins are included.
- Android password-recovery UI and deep-link registration are implemented; actual Supabase configuration and real email/device verification remain outstanding.
- Latest recovery hardening handles cold-start recovery links and retries security setup after account readiness; build verification is pending.
- Back handling currently tracks top-level tabs only. Nested modal/panel handling and device verification remain outstanding.
- The actual HTML is large/minified and must be inspected in the packaged build or through a safe source-inspection route before claiming viewport/scale completion.
- No physical-device verification has been completed for full-screen scale, biometric unlock, automatic locking, keyboard, network feedback, restoration, WhatsApp receipt handoff or full business regression.
- A successful CI build confirms compilation/signing only; it does not prove runtime behaviour.

## Current engineering work (2026-12-01 — coordinated release, no APK issued)

- Build 70 generator explicitly wrote an opaque navy legacy-icon background. The current branch generator now creates circular transparent launcher marks and a transparent adaptive background; Build 70 did not contain that correction.
- The Android shell now uses a controlled branded-reveal timeline and decorates the fingerprint-access card. Native fingerprint verification remains user-triggered.
- The branded reveal now completes on the final tagline animation event, with a 6.5-second WebView safety fallback and a short reduced-motion path. The former fixed 5.2-second wait is removed; the overlay still fades out after the final animation completes.
- The startup regression script is now part of the Android build gate and checks the complete inline HTML script set, route restoration, security-lock ordering, reveal completion, fingerprint card, viewport, scroll chaining and Record Sale categories before native packaging.
- Password/fingerprint unlock now explicitly activates the intended route, waits for the route view to become selected, and only then removes the security layer. If the route cannot be restored, the lock remains instead of exposing a blank workspace.
- Root-cause correction: fresh account verification no longer replays a persisted last-route value over the dashboard. Every successful account-ready event now resets the in-memory return route to `home`, including signing out and back into the same account; temporary background/foreground unlock continues to restore the actual route captured from the live screen. This removes the competing one-shot startup route path.
- Added a branch-only Android startup regression workflow. It checks Android shell module syntax, parses all inline application scripts, and asserts dashboard-first sign-in, live-route resume, lock ordering, fingerprint UI, viewport, scroll rule and Record Sale category navigation. These are automated source checks, not a substitute for physical-device testing.
- Each future CI build receives a unique Android versionCode/versionName so installed updates can replace the previous package cleanly.
- Android-only CSS now enforces vertical scroll chaining for nested scroll areas. Browser presentation remains unchanged.
- Removed a contradictory Android-only header override that added a second 24px status-bar inset and forced a 106px header/menu offset even though the native shell sets `StatusBar overlaysWebView=false`. The standard 82px header and safe-area menu offset now apply; the browser layout is unchanged.
- Startup regression tests now assert non-overlay status-bar mode, the absence of duplicate top padding, and the standard header/menu offset, in addition to full-size WebView and 100% text-scale settings.
- The current HTML already contains main-category → subcategory sale navigation; preserve it.
- The packaged `www/index.html` already presents the four fixed main categories first, then their subcategories, then products. The Record Sale cart, discounts, customer details, payment and checkout markup remain outside this category-only flow and are unchanged.
- Android hardware Back now follows the nested Record Sale flow before leaving the Sales route: product list → subcategories → four main categories. The build workflow includes a static guard for this behaviour; device verification is still required.
- Security fallback correction: a failure to read the optional biometric preference no longer skips the restored-session account lock. The shell now keeps the lock active and falls back to account-password unlock; a regression assertion protects this path.
- Navigation correction: `BURHAN_LUX.go()` delegates to `showTab()`, so wrapping both independently previously added duplicate Back-stack entries for a single navigation. The Android shell now suppresses the nested `showTab()` history write during a `BURHAN_LUX.go()` call, while preserving direct `showTab()` navigation. Regression assertions cover single-entry history and suppression cleanup.
- Back-stack correction: restoring a previous route through the wrapped router was adding the route being left back onto the history stack. Repeated Back presses could therefore toggle between two screens. Back-driven route restoration and dashboard fallback now suppress history writes; regression assertions cover both paths.
- Build 70 was unpacked for inspection. Build 71 failed an earlier source-calibration check before icon generation or APK compilation. The current branch source checks have been updated; no new APK has been issued.
- Static syntax checks currently pass for the Android shell and all 48 inline scripts in the Business Store HTML. These checks do not replace Android-device verification.

### Remaining evidence-based gaps

- The launcher icon still needs inspection on a newly installed package; Android launcher caching can affect what appears.
- The customer receipt image currently uses the generic Android share sheet. It does not yet guarantee opening the registered customer WhatsApp conversation with the image attached.
- Style Hub contains public catalogue/order endpoints and owner-side product/order queries, but live end-to-end catalogue and order synchronization has not been verified on the device.
- The scroll audit found 66 scrollable CSS rules. No overscroll-behavior contain/none rules were found; the Android-wide auto override is now in place, but real top/bottom handoff still needs device testing.
- Save/delete dialogs are present in many destructive workflows; full confirmation and error-feedback coverage remains to be audited.
- The complete business regression, security, password recovery, biometric, app restoration, keyboard, network and external-activity return tests remain outstanding.
## Release hold
Do not distribute the APK yet. Keep development on `android-experience-complete`, preserve `main`, and release only after the above checks pass.
