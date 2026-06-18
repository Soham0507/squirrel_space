# Squirrel Space — API & Integration Setup (Developer Handoff)

This document explains how to wire up the data-capture and ops stack: **Google (interim), HubSpot, Slack, and Notion**. The website currently uses a Google Apps Script as the interim capture backend; HubSpot is the desired future state.

---

## 0. Current state (as of this handoff)

- The static site posts every form via a shared `ssCapture(type, fields)` helper to a **Google Apps Script Web App** (interim backend). It writes a row to a Google Sheet and emails `emily@squirrel-space.com`.
- HubSpot account is connected but **read-only** — writing contacts needs re-authorization with write scopes (below).
- Notion holds the documentation/context layer (pages + text). Binary assets are uploaded manually or via the Google Drive connector.
- Slack is used by the team; optional inbound notifications can be added.

---

## 1. Google (interim capture + reporting)

### 1a. Apps Script Web App
1. Open the Google Sheet that will hold submissions (one tab per form type: `Members`, `CoachRequests`, `EmployerInquiries`, `SponsorDownloads`, `Contact`, `Donations`).
2. Extensions → Apps Script. Paste `CAPTURE_GoogleAppsScript.gs` (in this handoff).
3. Deploy → New deployment → type **Web app**. Execute as **Me**; access **Anyone**. Copy the Web App URL.
4. In the site's shared chrome, set `var SS_CAPTURE_URL = "<that URL>";`
5. Test each form once; confirm a row lands and the email arrives.

### 1b. Weekly report email (optional)
- Add a time-driven trigger on `sendWeeklySummary()` (in the .gs) → emails `emily@squirrel-space.com` a digest each Monday.

### 1c. Google sign-in for the Acorn Wall (future)
- Create an OAuth 2.0 Client ID (Google Cloud console → Credentials). Add the site origin to authorized origins. Drop the client ID into the Acorn Wall page when wiring to live Wix groups.

---

## 2. HubSpot (desired CRM state)

### 2a. Re-authorize with write scopes
1. HubSpot → Settings → Integrations → Private Apps (or the connected app).
2. Grant scopes: `crm.objects.contacts.read`, `crm.objects.contacts.write`, `forms`, `crm.schemas.contacts.write`.
3. Copy the access token; store it as a server-side secret (never in client HTML).

### 2b. Create custom contact properties
In Settings → Properties → Contact properties, create:
- `contact_type` (dropdown: Member, Sponsor Prospect)
- `neurotype` (dropdown: ADHD, Autistic, AuDHD, Ally/Supporter, Prefer not to say)
- `reason_for_visit` (single-line text — "What I hope to find in Squirrel Space is:")
- `campaign_source` (single-line text)
- `linkedin` (single-line text, URL)
- `num_form_submissions` (number)
- `avg_pageviews` (number)
(Standard properties already exist: firstname, lastname, email, phone, company, jobtitle, industry, lifecyclestage, hs_lead_status.)

### 2c. Point capture at HubSpot
- Option A (simplest): build **HubSpot Forms** and embed them, or post to the Forms API endpoint `https://api.hsforms.com/submissions/v3/integration/submit/{portalId}/{formGuid}`.
- Option B: server endpoint receives `ssCapture` JSON, maps fields → HubSpot property names (see CRM field map), upserts the contact via the Contacts API. Keep the Google Sheet as an archive.

### 2d. Tracking script
- Install the HubSpot tracking code on every page for pageview/engagement metrics (`avg_pageviews`).

---

## 3. Slack (team notifications — optional)

1. Create a Slack app (api.slack.com/apps) → Incoming Webhooks → add to the workspace channel (e.g. `#leads`).
2. Copy the webhook URL; store server-side.
3. In the capture backend (Apps Script or server), after a successful write, `POST` a short JSON message to the webhook:
   `{"text":"New <type> submission from <name> — <email>"}`
4. Recommended: separate channels for member vs sponsor leads so the team can triage.

---

## 4. Notion (documentation / context layer)

- Notion holds the **context layer** (brand rules, link map, assets index, CRM field map, handoff). The API used here creates **pages and text only** — it **cannot upload binary files**.
- To store the actual files: drag them onto the matching Notion page in the app, OR connect the **Google Drive connector** and link them.
- The `Notion_Asset_Upload_Checklist.xlsx` lists every file and the page it belongs on, for the VA.
- Hub page: **Squirrel Space — Context Layer & Brand Home**. Subpages: Website Pages & Link Map, Website Assets Index, Service PDFs & Forms, CMS Reference, Data Layer & Tech-Stack Mapping, CRM Contacts & HubSpot Field Map, HANDOFF v4, Google Apps Script.

---

## 5. Production to-dos (summary)
- Stand up a relational DB + dashboards; point `ssCapture` at the API; keep the Sheet as archive.
- HubSpot: re-authorize (write), create the 7 custom properties, build Forms, install tracking.
- Donations: Stripe Checkout + webhook → confirmed donations (or embed the Wix widget).
- Acorn Wall: add the Google sign-in client ID; wire to live Wix groups.
- Swap interim fonts (Poppins/Inter) to licensed Acumin Condensed Bold for production.
