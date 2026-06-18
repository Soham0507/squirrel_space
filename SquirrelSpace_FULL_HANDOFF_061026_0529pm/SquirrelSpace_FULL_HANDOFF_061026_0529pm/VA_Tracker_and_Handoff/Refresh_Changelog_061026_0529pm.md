# Squirrel Space — Refresh Changelog
Build: 061026_0529pm

## This build — employers + donate + CMS v5

### Employers page (employers.html)
- ADDED "Fund a need directly" quick-give section directly under the hero:
  four one-tap donate buttons — $80 (coaching session), $200 (therapy session),
  $1,000 (assessment voucher), $2,500 (program expansion). Each calls
  ssQuickGive(): logs the gift via ssCapture(type=donation, status=quick-give)
  and redirects to the Wix /support checkout with the amount pre-filled
  (?amount=&frequency=One time&sponsorType=&comment=).
- ADDED "Sponsor a Squirrel Space campaign" section: Disney trip → Bash page,
  August Bash → Bash page, 2026/2027 Vouchers/Scholarships/Program Funding →
  Sponsorship menu PDF + Donate.
- ADDED "Ways to sponsor in 2026" tier cards (5 tiers + a "Not sure?" card),
  each with "More info" → Corporate_Sponsorship_Tiers.pdf and "Donate now".
- "Donate now" on every tier now routes to OUR donate form with the campaign/
  tier/amount pre-filled (donate.html?sponsor=&amount=&tier=&campaign=) so the
  donor's selection carries through.
- ADDED "Request to sponsor" form (#sponsor-request): name, organization, work
  email, phone, campaign/fund, tier, notes. Submits via ssCapture
  (type=sponsor_request) + mailto to emily@squirrel-space.com (cc info@).
- REMOVED the "Build a CRG with Squirrel Space" section (not needed).
  NOTE: the CRG one-pager still ships as a download card in "Download our
  overview docs" (CRG_CommunityResourceGroup.pdf) — that's a PDF link, not the
  removed section.

### Donate page (donate.html)
- The quick-give buttons were briefly here; they now live on the EMPLOYERS page.
- ADDED query-param prefill (ssPrefillDonate): the employer tier "Donate now"
  links populate amount (and matching chip), frequency, sponsor type, and a
  comment ("Campaign: … · Tier: …"). Fees recalc automatically.
- Existing donate flow unchanged: ssCapture(type=donation) + redirect to Wix
  /support with all fields for pre-fill.

### CMS workbook → v5 (SquirrelSpace_CMS_REFRESH_061026_v5.xlsx)
- Sponsorship sheet: added ctaUrl (per-tier donate-form prefill link) and
  fileUrl (Corporate_Sponsorship_Tiers.pdf) columns. Existing columns preserved.
- NEW "Quick Give" sheet: the four push-button presets, their labels, sponsor
  type, and the Wix redirect URL with amount pre-filled.
- README bumped to v5. 0 formula errors.

## STILL PENDING (not done in this build)
- CAPTURE_GoogleAppsScript.gs does NOT yet handle the new `sponsor_request`
  type or the quick-give donation rows — needs a tab/handler added before those
  capture to the Google Sheet. (Mailto + Wix redirect work regardless.)
- Wix /support must read the query params for amounts/fields to actually
  pre-fill on the Wix side.
- SS_CAPTURE_URL is still "" on every page — set it once the Apps Script is
  deployed for Google Sheet capture to go live.
