# Squirrel Space — Website Refresh: From Broken Links → Now

A change record for Notion and the developer, documenting the journey from this morning's broken-links version of the site to the current state.

**Starting point:** https://squirrel.requisor.io/home.html — the version *before* the Google API/script changes, *before* the donation auto-populate, *before* the Google Sheet reports, and *before* the Find Care / provider / home-link fixes.

---

## 1. The bug we started with
Home page "Learn more" links (Squirrel Steps, Leadership, Wellness, Movement) all pointed to `overview.html` — an **internal-doc page** that should never have been linked from consumer pages. Find Care's "View services" did the same. This was the broken-links issue.

## 2. What we fixed (in order)
1. **Home "Learn more" links** now route correctly:
   - Squirrel Steps → `#squirrel-steps` (same-page section, with a downloadable PDF overview)
   - Leadership → `find-care.html#leadership`
   - Wellness → `find-care.html#wellness`
   - Movement → `find-care.html#movement`
2. **Home Squirrel Steps section** added (`id="squirrel-steps"`) with an embedded, downloadable Squirrel Steps overview PDF + a contact mailto.
3. **Find Care** built out: a full **Services** section (Squirrel Steps, Career & Burnout, Well-being & Wellness, Leadership & Executive, Life, Adaptive Movement) and a **Featured Coaches** section with all 6 providers, each linked to their **real booking link** (Calendly/Google calendar) or a request form where no booking URL exists.
4. **Internal-doc pages removed:** `overview.html` and `requirements.html` deleted; every reference to them removed from `sitemap.html` and `start.html`. Nothing links to internal docs anymore.
5. **Donate** now captures the entered amount + frequency and passes them to the Wix `/support` page (auto-populate intent).
6. **Resources** CTAs: live items route to real pages (quiz, Squirrel Steps overview, adaptive movement); items without a real destination yet render as non-clickable "coming soon" instead of dead links.

## 3. Data capture added (interim → desired)
- Shared `ssCapture(type, fields)` helper posts every form to a **Google Apps Script Web App** → writes to a Google Sheet and emails `emily@squirrel-space.com`. (See API_Setup_Instructions.md.)
- Identified the need for **Google Sheet reports** for: members, contact-us, bookings, and prospective/employer-sponsor data → delivered as the example trackers workbook.
- **HubSpot** mapped as the desired CRM state (custom properties + field map documented).

## 4. Verification (current state)
- **18 consumer-facing HTML pages** (down from 20 after removing the 2 internal-doc pages).
- **0 broken internal links.** Clean render on mobile (390px) and desktop (1280px).
- **Link routing audit:** every real link routes to one of four destinations — a consumer HTML page, a downloadable PDF, a form submit (`ssCapture`), or an email/booking link. No link routes to an internal-doc page.

## 5. How to update the live site from here
1. Replace the current `squirrel.requisor.io` HTML with the files in `1_Website_HTML.zip` (this package). `index.html` redirects to `home.html`.
2. Wire `ssCapture` to the live capture backend: set `SS_CAPTURE_URL` (Google now; HubSpot/endpoint later) — see API_Setup_Instructions.md.
3. Confirm the Donate redirect targets the live Wix `/support` URL.
4. Replace interim fonts (Poppins/Inter) with licensed Acumin Condensed Bold for production.
5. Swap any CMS `[upload]` photo placeholders with real images.

## 6. Known follow-ups (not blockers)
- A few Resources items are "coming soon" until their real URLs/assets exist (Canary Code, Embracing Autism badge, Superpower banner, RSVP/YouTube links, Mirna's articles).
- Acorn Wall needs the Google sign-in client ID and live Wix group wiring.
