# BURHAN Business Store — Android preparation

> **Current work is on branch `claude/sharp-noether-0w2et9`. Read `CLAUDE.md`.**

This repository contains the Capacitor Android wrapper scaffold for the approved BURHAN Business Store HTML app.

## Frozen source versions
- Business Store: V4.13.81 — Confirmed Order Checkout Fix
- Style Hub: V31 — Compact Product Gallery Controls

## Important
The Business Store is the Android app entry point (`www/index.html`). The Style Hub remains a separate customer-facing page (`www/style-hub.html`).

Do not replace or rebuild the approved HTML sources during Android packaging. Keep the existing Supabase testing environment unchanged until production migration is deliberately scheduled.

## Build
The GitHub Actions workflow **Build BURHAN Android APK** is manually triggered from the Actions tab. It builds a debug APK and uploads it as a workflow artifact.

The source HTML files must be present in `www/` before running the workflow.
