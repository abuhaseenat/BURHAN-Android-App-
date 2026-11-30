# BURHAN Android Experience — Consolidated Release Plan

Branch: `android-experience-complete`
Baseline: successful signed APK from workflow run #19 (commit `76084cd6b9182ac64f020dcbb684be6f2fe615a7`).
Scope: Android wrapper and Android-only experience. Preserve the existing browser HTML experience and all working business logic.

## Non-negotiable safeguards
- Work on this branch; do not replace `main` or the user's installed app during development.
- Treat the existing BURHAN HTML and data model as the source of truth.
- Keep changes Android-scoped wherever possible; browser presentation and behaviour must remain unchanged.
- Do not ship a new APK until the full acceptance checklist below passes.
- Never store account passwords, recovery codes, or biometric secrets in localStorage or source code.
- Do not promise recovery by phone unless the Supabase project has a configured and verified phone recovery flow.

## Workstreams

### 1. Full-screen Android WebView
- Remove the Android-only 90% page zoom still present in the APK's HTML.
- Audit viewport metadata, safe-area insets, Android status/navigation bars, edge-to-edge configuration, and WebView sizing together.
- Avoid fixed pixel assumptions that create header gaps or clipped content.
- Keep normal browser layout unchanged.
- Verify portrait layouts, keyboard open/close, scrolling, dialogs, and bottom navigation on small and large screens.

### 2. Back navigation
- Add the Capacitor App plugin and own the Android hardware back-button event.
- Track top-level `showTab()` transitions without breaking the app's existing wrappers and render hooks.
- Back should return to the previous app view; nested overlays/dialogs and nested sales/product panels should close or return to their parent before top-level navigation changes.
- At the dashboard root, show a clear exit confirmation; only exit after explicit confirmation.
- Avoid duplicate history entries and loops when restoring a previous view.

### 3. Account security
- Reuse the existing Supabase account email/password sign-in; do not introduce a second unrelated local password.
- Add a branded forgot-password request and recovery-completion flow using Supabase Auth.
- Register and test an Android deep link for password recovery; verify the Supabase Auth redirect allow-list is configured before claiming the flow works.
- Add optional native biometric unlock using a Capacitor-8-compatible plugin.
- Biometric enablement must follow a successful account password sign-in. Biometrics only unlock the local app session; they do not replace Supabase authentication or create a reusable password.
- Keep password sign-in available as fallback.
- Add app-lock behaviour on resume according to a clear inactivity/background policy, with a sensible owner-controlled setting if supported.
- Add a conservative temporary delay/lockout for repeated local unlock failures; never lock or alter the Supabase account because of local biometric failures.
- Keep recovery codes and credentials out of local storage/logs.

### 4. Branded splash screen
- Create the selected Option C: premium navy base, controlled orange/gold light sweep, precise BURHAN logo reveal, restrained particles, and a short transition.
- Use a native launch/splash background to avoid a white/blank flash, then a lightweight in-app animation.
- Respect Android splash-screen timing and reduced-motion/accessibility preferences.
- Do not delay first usable screen or replay the full animation on every brief resume.

### 5. Launcher icon
- Inspect the original logo's transparent bounds and visible-content ratio.
- Generate legacy and adaptive icons with Android-safe margins and a balanced foreground; do not distort or crop the logo.
- Preview the generated icon at launcher sizes and in both circular and squircle masks before accepting it.

### 6. Reliability and data protection
- Keep local business records untouched by authentication, biometrics, app updates, and splash changes.
- Verify offline/online status feedback, keyboard layout, app resume, external activity return, and natural scroll handoff.
- Preserve the BURHAN Normal Scroll Rule.

## Test and release gates
1. Static review of HTML, JS, Android config, manifest, plugin versions, icon assets, and auth flow.
2. Build debug APK and run automated/static checks without publishing it to the user.
3. Build signed release APK and verify package ID, version, signing certificate, and signature.
4. Test app launch, login, session restoration, forgot-password email/deep-link/reset, biometric enable/disable/fallback, lock on resume, and sign-out.
5. Test back navigation across every top-level view, nested panel, modal, and dashboard exit.
6. Test full-screen display, safe areas, keyboard, bottom nav, orientation/viewport changes, and icon masks.
7. Regress core business flows: inventory, product photos, categories, sales/cart/checkout, debts, POS, charging, reports, history, staff access, website/orders, receipts, backup.
8. Only after all release gates pass, provide one APK for user installation and a concise test checklist.

## Current audit findings
- The successful APK's HTML still contains `html.burhan-android-app { zoom: 0.90; }`; the earlier workflow correction did not actually make it into that APK. This must be fixed and verified in the packaged APK, not just in workflow source.
- The app currently uses an existing Supabase email/password account flow in the Website & Cloud section. It already persists Supabase sessions and verifies business membership.
- The app's top-level `showTab()` function is reassigned/wrapped multiple times. Back-stack integration must be installed after those wrappers and must preserve their side effects.
- No `popstate`, browser-history, or Android `backbutton` handling was found in the packaged HTML.
- The current `package.json` includes Capacitor Android/Core/Share but not the App or biometric plugin.
- Existing HTML has a staff activation email flow using `resetPasswordForEmail`; owner password recovery needs a separate carefully configured flow and tested deep link.
- Current icon generator renders the logo at 94% for standard launcher icons and 78% for adaptive foreground; source artwork transparency and Android mask safe-zone need to be measured before changing these values.

## Open technical dependency
Supabase Auth must allow the app's recovery redirect URI, and the recovery email template must include a valid recovery link. Verify project settings and the deployed Android deep link before enabling the user-facing reset flow.