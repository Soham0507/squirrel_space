# SQUIRREL SPACE — HANDOFF / CONTEXT LAYER (v4 — updated June 2026)
*Paste this whole file at the start of a new chat. Attach the website folder + CMS too.*

## FIRST INSTRUCTION TO CLAUDE (do exactly this)
- EDIT the user's REAL HTML files ONLY. Do NOT rebuild from scratch. Do NOT invent content, links, or images.
- If you need an image/file/copy you don't have, STOP and ASK. Never hallucinate.
- Verify every change by rendering/grepping before claiming it's done. Keep responses short.
- Test links in a real browser before declaring success. The in-app file preview 404s on links
  (sandbox can't see sibling files) — that is NOT a code bug; open from the real folder to test.

## THE REAL FILES (source of truth)
Self-contained static site, 20 HTML pages (open home.html). These are the ONLY base.
Pages: home, members, employers, find-care (="Find Care", renamed from providers.html),
resources, about, donate, book-coach, reach-out, employer-inquiry, contact, start, sitemap,
overview, requirements, index, acorn-wall, squirrel-quiz, terms, privacy.
Images baked in as base64 (treehouse hero, hammock squirrel, acorn branch, blue canary GIF, logo).
CMS = SquirrelSpace_CMS_REFRESH_060826_v1.xlsx.

Architecture: nav ribbon + header + footer + Terms popup are injected by a shared <script>
("Shared chrome") that is byte-identical on every page. Edit it once → applies everywhere.
Mobile nav collapses to a hamburger; August Bash + Donate CTAs move into the hamburger menu on mobile.

## DELIVERABLE PACKAGE STRUCTURE (non-zipped, labeled)
SquirrelSpace_Website_Package/
  01_Website_HTML/   — all 20 pages + images (start at home.html)
  02_Images/         — brand images
  03_Forms_PDF/      — fillable intake + donation PDFs
  04_Slide_Decks/    — 5 PPTX (Pitch, Site Walkthrough, User Stories, Internal Requirements, Legacy Health ERG)
  05_CMS/            — content workbook
  06_Handoff_Docs/   — this file
  README.md          — how to test + production to-dos

## CURRENT STATE — DONE & VERIFIED
- NAV: August Bash + Donate buttons on every page. August Bash button is **Jasmine's Beat purple #603084**
  (hover #4d266a) — intentional co-branding for JB's event (the only sanctioned purple besides the canary GIF).
- Acorn Wall in nav + footer on every page.
- HOME "Featured Services" (eyebrow "Featured Services", heading "ND-Affirming Coaching, Wellbeing, and Therapy"):
  4 cards (Squirrel Steps, Leadership & ND-Burnout, Well-being & Wellness, Well-being & Adaptive Movement),
  NO numbers. Each card: "Learn more" + "Book now". Adaptive Movement "Book now" → Jasmine's Beat Calendly.
- HOME "Squirrel Steps Journey": now **4 modular parts** — Question · Discover · Understand · Re-define —
  framed as **non-linear & personalized** ("we create the container and bring the coaching; you move through
  the parts that are right for you, in the order that fits your life"). Labels read "A space to …", no numbers.
- HOME "Find your path" two boxes: warm palette (employer = deep burnt orange, community = lighter orange;
  NO green/orange clash). Directional arrows: **corporate/employers always LEFT (←), members/community always
  RIGHT (→)** — applies at every path-choice moment (hero CTAs + the two path boxes). Employer box is on the
  left, community box on the right. Box CONTENT links: employer box → employers.html, community box → members.html.
  CTA buttons kept: employer box button → employer-inquiry.html; community box button = "Become a member today →".
- MEMBERSHIP FLOW: community button → book-coach.html?flow=member. In member mode the page reframes
  (eyebrow "Join the community", H1 "Become a member today.", button "Become a member →", member box pre-checked).
  On submit: emails emily@ cc info@, shows a "Welcome to the community" confirmation, and routes to
  **find-care.html** (with a 6s auto-redirect fallback). Normal discovery-call flow (no ?flow=member) unchanged.
- INTAKE FORM (book-coach.html): 3 questions (self-ID, primary reason, free-member checkbox) → mailto emily@ cc info@.
- ALL contact CTAs (contact, reach-out, employer-inquiry) → mailto emily@ cc info@. August Bash CTAs external.
- FIND CARE (find-care.html, renamed from providers.html): purpose router (Services / Resources / Donate) + Squirrel Quiz link.
- SQUIRREL QUIZ (squirrel-quiz.html): 10 Qs, 5 types, hidden scoring, no clinical labels → resources.html?interest=&identity=.
- RESOURCE LIBRARY (resources.html): CMS-driven, category chips, interest+identity filtering from quiz,
  honest pending markers ("Article in progress" / "Date & link TBA").
- ACORN WALL (acorn-wall.html): Google sign-in (GIS hook + demo fallback), 6 real groups + live member counts
  + live Wix group URLs, tabs All/My Groups/Suggested, per-group threads, "Share your acorn" form.
- TERMS + PRIVACY: first-visit acknowledge popup (localStorage + attaches to Google profile). Effective 12/29/2025.
  "Squirrel Space is NOT a healthcare provider, NOT HIPAA." Full terms.html + privacy.html pages.
- DONATE (donate.html): branch + colored-acorn hero kept. "Make a Donation" form mirrors the live Wix form
  (Frequency One time/Monthly/Yearly · Amount + quick chips · Comment 0/100 · auto "cover transaction fees") and
  hands off to https://www.squirrel-space.com/support. Fundraiser figure $8,000 of $50,000 (16%) on donate + home.
- ABOUT (about.html): combined mission copy (old Wix home wording + formal mission statement) +
  Requisor-style alternating photo/text team section with all 7 CMS bios (Emily, Mirna, Rachel, Mike, Cassie, Max, Joyce).
  Photos are initial-avatar placeholders marked "Add photo".
- SITEMAP (sitemap.html): primary navigation now includes Members, Employers, Find Care, Resources,
  Acorn Wall, About, **Donate**; plus Community/self-discovery (Acorn Wall, Squirrel Quiz), Legal (Terms, Privacy),
  and Project deliverables sections.
- CANARY BLUE ACCENT (#4E93A8): used sparingly for cohesion (eyebrow labels, a few accents). Warm orange/cream still dominant.
- PDFs: SquirrelSpace_Intake_Form.pdf, SquirrelSpace_Donation_Form.pdf — branded, fillable AcroForm fields.

## QA STATUS (last verified)
- 20/20 pages clean on mobile (390px) AND desktop (1280px): no overflow, no clipped text, no JS errors.
- 0 broken internal links. Nav click-through verified on every primary page.
- Path-choice arrow rule verified (employers ←, members →). Membership flow tested end-to-end.

## ORG FACTS
- 501(c)(3). EIN 39-3705350. Founder/ED: Emily Kapszukiewicz (Emily Kaps).
- Partner: Jasmine's Beat (Jasmine Mathew, CTRS) — adaptive dance/movement. JB brand purple = #603084.
- Emails: info@squirrel-space.com · emily@squirrel-space.com

## BRAND RULES (STRICT)
- Palette: warm orange / cream / brown + leaf-green #3E7A4F as a minor accent. Canary blue #4E93A8 used sparingly.
  NO purple anywhere EXCEPT: (a) the blue canary GIF, and (b) the August Bash button = Jasmine's Beat purple #603084.
- Hero = green watercolor treehouse + glowing acorn lanterns + hammock squirrel inset.
- Identity-first, strengths-based, non-pathologizing. Rainbow infinity (never puzzle piece).
- Squirrel Quiz shows squirrel types, NEVER clinical labels.
- Path-choice moments: corporate/employers LEFT with ← arrow; members/community RIGHT with → arrow.

## EXTERNAL LINKS (keep as-is)
- August Bash: https://celebrated-granita-948b48.netlify.app/
- Donate payment (Wix): https://www.squirrel-space.com/support
- Jasmine's Beat booking: http://www.calendly.com/jasminesbeat
- Squirrel Steps beta signup: https://forms.gle/SBNnzMLm6ubgQZ4D6
- Live Acorn Wall (Wix): https://www.squirrel-space.com/acorn-wall

## PRODUCTION TO-DOS (developer)
- Wire forms to HubSpot / Calendar + server-send email (currently mailto demo).
- Donation form: connect Stripe at squirrel-space.com/support.
- Acorn Wall: add Google sign-in client ID; load accounts.google.com/gsi/client; wire to live Wix groups
  (sample posts marked). Confirm the hidden 7th group (live "All" tab shows 7; 6 public groups exposed).
- Replace CMS [upload] photo placeholders with real team/provider images.
- Fonts: Poppins (display) + Inter (body) interim; Acumin Condensed Bold is the production target.

## CMS (SquirrelSpace_CMS_REFRESH_060826_v1.xlsx)
Sheets: README · Team · Providers · Services · Resources · Resource Directory · About · Sponsorship · Page Copy · Acorn Wall.


## SERVICE PDFs (branded; 2_CMS_Forms_Sitemap.zip -> Service_PDFs/)
All branded with the Squirrel Space logo + footer carrying EIN 39-3705350, Oregon Charitable ID 71447, and Emily@squirrel-space.com.
- Coaching101.pdf (new; full service list from squirrel-space.com/copy-of-services)
- SquirrelSteps_OnePager.pdf (new)
- JasminesBeat_AdaptiveDance.pdf (flyer + footer; Jasmine email jbtherapeuticsvcs@gmail.com)
- ELI_Workshop.pdf (new from flyer content)
- CRG_CommunityResourceGroup.pdf (flyer + footer)
- SquirrelSpace_Services.pdf (flyer + footer)
- Corporate_Menu.pdf (NEW from Legacy ERG content)

## NOTION (Context Layer & Brand Home + subpages)
HANDOFF v4 - Google Apps Script - Data Layer & Tech-Stack Mapping (Slack/Claude/Google Drive/Gmail/HubSpot/Notion) - Website Pages & Link Map - Website Assets Index - Service PDFs & Forms - CMS Reference. Notion API stores text/pages, not file attachments; drag binaries onto pages or link Google Drive.
