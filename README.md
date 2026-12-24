# BugSnap — Visual QA & Instant Bug Reports

A 100% local-first Chrome Extension (Manifest V3) for developers, QA testers, and web agencies to capture annotated screenshots, console errors, failed network requests, and browser metadata in one click.

## Project Structure
- `extension/` — Ready-to-load Chrome Extension (Manifest V3, zero build step required).
- `landing/` — Static marketing landing page (`index.html`) + Chrome Web Store compliant Privacy Policy (`privacy.html`).
- `docs/LAUNCH_PLAYBOOK.md` — Step-by-step guide for local testing, Lemon Squeezy payment setup, Chrome Web Store publishing, and launch distribution.

## Quick Local Test
1. Open `chrome://extensions/` and enable **Developer mode**.
2. Click **Load unpacked** and select `extension/`.
3. Open any website, click BugSnap, and use demo key `BUGSNAP-PRO-DEMO-2026` to test Pro exports.
