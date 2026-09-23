# Squirrel Space

## Overview
Squirrel Space is a static, multi-page marketing/community website for a 501(c)(3)
nonprofit. It was originally exported from Google Apps Script and consists of
self-contained HTML pages (images are base64-embedded, no external CSS/JS bundles)
plus a set of downloadable PDFs. This repo wraps those static files in a small
Express server so the site can be previewed and published on Replit.

## Architecture
- `server.js` — Express static file server (port 5000). Serves `public/`, gzip
  compression enabled, `/` serves `home.html`, unknown HTML routes fall back to
  `home.html`.
- `public/` — the web root: all site HTML pages, PDFs, and `index.html`
  (redirects to `home.html`).
- `SquirrelSpace_FULL_HANDOFF_061026_0529pm/` — original handoff archive
  (source HTML, assets, Google Apps Script, CMS workbooks, developer docs). Kept
  for reference; not served.

## Running
- Workflow "Start application" runs `npm start` (`node server.js`) on port 5000.

## Notes / Future Work (from developer handoff)
- Forms post via a shared `ssCapture()` helper to a Google Apps Script Web App.
  `SS_CAPTURE_URL` is currently empty — set it once the Apps Script is deployed.
  See `SquirrelSpace_FULL_HANDOFF_061026_0529pm/.../Refresh_and_Handoff/`.
- HubSpot/Slack/Notion integrations and Stripe donations are documented in the
  handoff but not wired up.

## Analytics
- Google Analytics (GA4) owns all website behavior analytics — pageviews,
  sessions, pages, sources/referrals, and engagement come from `gtag.js`
  itself; `public/analytics.js` sends custom behavioral events (member
  prompts/signup/login, form starts/submits, CTA clicks, donation checkout
  starts, scroll depth) through that same `gtag()` call. `GA_MEASUREMENT_ID`
  (a `G-XXXXXXX` id) is currently unset — set it as a secret to activate GA;
  until then `/api/config.js` skips loading `gtag.js` and events are dropped
  silently (no queuing/retry — see `server.js`'s `/api/config.js` route).
- Umami has been removed. The Google Sheet / Apps Script capture layer
  (`ssCapture`, `/api/confirm`) is unrelated to this and still handles
  structured operational records (registrations, forms, requests).

## User preferences
- (none recorded yet)
