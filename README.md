# BURHAN Business Store — Android preparation

This repository contains the Capacitor Android wrapper scaffold for the approved BURHAN Business Store HTML app.

## Frozen source versions
- Business Store: V4.13.81 — Confirmed Order Checkout Fix
- Style Hub: V31 — Compact Product Gallery Controls

## Important
The Business Store is the Android app entry point (`www/index.html`). The Style Hub remains a separate customer-facing page (`www/style-hub.html`).

Do not replace or rebuild the approved HTML sources during Android packaging. Keep the existing Supabase testing environment unchanged until production migration is deliberately scheduled.

## Build
The GitHub Actions workflow **Build BURHAN Android APK** runs on pushes to `main` or `android-experience-complete`, and can also be started manually. It builds and signs a release APK, verifies the APK signature, and uploads the APK as a workflow artifact.

The approved HTML entry point and supporting files must be present in `www/` before running the workflow. A successful build confirms packaging and signing only; it does not replace physical-device testing. Do not distribute a build until the Android release acceptance checklist has passed.
