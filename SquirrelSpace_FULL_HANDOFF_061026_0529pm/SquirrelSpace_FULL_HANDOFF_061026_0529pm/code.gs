var NOTIFY_EMAIL = 'emily@squirrel-space.com';
var NOTIFY_CC    = 'info@squirrel-space.com';

/* type -> { tab, headers[] }  Each website form type maps to one tab. */
var SCHEMA = {
  member: { tab: 'Members',
    headers: ['Timestamp','First','Last','Email','Service interest','ND identity','Reason for visit','Source'] },
  coach_request: { tab: 'CoachRequests',
    headers: ['Timestamp','First','Last','Email','Service interest','Preferred coach','Reason','Source'] },
  contact: { tab: 'Contact',
    headers: ['Timestamp','Name','Email','Subject','Message','Source'] },
  reach_out: { tab: 'ReachOut',
    headers: ['Timestamp','Name','Email','Topic','Message','Coach','Source'] },
  employer_inquiry: { tab: 'EmployerInquiries',
    headers: ['Timestamp','Organization','Contact','Email','Interest','Desired tier','Seats','Est value','Source'] },
  sponsor_request: { tab: 'SponsorRequests',
    headers: ['Timestamp','Name','Organization','Email','Phone','Campaign / fund','Tier','Notes','Status','Source'] },
  sponsor_download: { tab: 'SponsorDownloads',
    headers: ['Timestamp','Name','Email','Asset','Source'] },
  donation: { tab: 'Donations',
    headers: ['Timestamp','Name','Email','Sponsor type','Amount','Frequency','Cover fees','Campaign / label','Status','Source'] }
};

/* ---------- Web app entry points ---------- */
/* POST is how the website's ssCapture() helper submits (JSON body, no-cors). */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var type = (data.type || '').toString();
    var fields = data.fields || data;       // tolerate either shape
    return _capture(type, fields);
  } catch (err) {
    return _json({ ok:false, error: String(err) });
  }
}

/* GET serves two purposes:
 *   1. No ?type  -> a health check so you can confirm the deployment is live
 *      in a browser (otherwise opening the /exec URL errors "doGet not found").
 *   2. With ?type=...&email=...  -> a CORS-free capture fallback for any form
 *      that prefers a GET beacon over a POST. Routes through the same handler. */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var type = (params.type || '').toString();
    if (!type) {
      return _json({ ok:true, service:'Squirrel Space capture', status:'live',
                     types: Object.keys(SCHEMA) });
    }
    return _capture(type, params);
  } catch (err) {
    return _json({ ok:false, error: String(err) });
  }
}

/* Shared capture: validate type, write a row, email Emily. Used by POST and GET. */
function _capture(type, fields) {
  var conf = SCHEMA[type];
  if (!conf) { return _json({ ok:false, error:'unknown type: ' + type }); }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(conf.tab) || _makeTab(ss, conf);
  var row = _rowFor(type, conf, fields);
  sheet.appendRow(row);

  _notify(type, conf, fields);
  _autoReply(type, fields);
  return _json({ ok:true, type:type });
}

/* Build the row in header order. 'Timestamp' is always first. */
function _rowFor(type, conf, f) {
  var now = new Date();
  var map = {
    'Timestamp': now,
    'First': f.first || f.firstName || '',
    'Last': f.last || f.lastName || '',
    'Name': f.name || ((f.first||'') + ' ' + (f.last||'')).trim(),
    'Email': f.email || '',
    'Phone': f.phone || '',
    'Organization': f.organization || f.org || f.company || '',
    'Contact': f.contact || f.name || '',
    'Service interest': f.service || f.interest || f.serviceInterest || '',
    'ND identity': f.identity || f.ndIdentity || '',
    'Reason for visit': f.reason || f.reasonForVisit || '',
    'Reason': f.reason || '',
    'Preferred coach': f.coach || f.preferredCoach || '',
    'Coach': f.coach || '',
    'Subject': f.subject || '',
    'Topic': f.topic || '',
    'Message': f.message || f.comment || '',
    'Interest': f.interest || f.service || '',
    'Desired tier': f.tier || f.desiredTier || '',
    'Tier': f.tier || '',
    'Seats': f.seats || '',
    'Est value': f.estValue || f.value || '',
    'Campaign / fund': f.campaign || f.fund || '',
    'Campaign / label': f.campaign || f.label || f.comment || '',
    'Notes': f.message || f.notes || '',
    'Asset': f.asset || '',
    'Sponsor type': f.sponsorType || f.sponsor || '',
    'Amount': f.amount || '',
    'Frequency': f.frequency || 'One time',
    'Cover fees': f.coverFees || 'No',
    'Status': f.status || 'New',
    'Source': f.source || type
  };
  return conf.headers.map(function(h){ return (h in map) ? map[h] : ''; });
}

function _makeTab(ss, conf) {
  var sh = ss.insertSheet(conf.tab);
  sh.appendRow(conf.headers);
  sh.getRange(1,1,1,conf.headers.length).setFontWeight('bold')
    .setBackground('#D05F34').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  return sh;
}

/* Email notification on each submission. */
function _notify(type, conf, f) {
  var label = type.replace(/_/g,' ');
  var subj = 'Squirrel Space — new ' + label;
  if (type === 'sponsor_request') subj += ' — ' + (f.organization || f.org || '');
  if (type === 'donation')        subj += ' — $' + (f.amount || '?');
  var lines = ['New ' + label + ' captured from the website:',''];
  for (var k in f) { if (f.hasOwnProperty(k) && f[k] !== '') lines.push(k + ': ' + f[k]); }
  lines.push('', 'Logged to the "' + conf.tab + '" tab.');
  try {
    GmailApp.sendEmail(NOTIFY_EMAIL, subj, lines.join('\n'), {
      from: NOTIFY_EMAIL, cc: NOTIFY_CC, name: 'Squirrel Space', replyTo: NOTIFY_EMAIL
    });
  } catch(e) {
    MailApp.sendEmail({ to: NOTIFY_EMAIL, cc: NOTIFY_CC, replyTo: NOTIFY_EMAIL,
      name: 'Squirrel Space', subject: subj, body: lines.join('\n') });
  }
}

/* Confirmation reply to the person who submitted the form. */
function _autoReply(type, f) {
  var email = f.email || f.Email || '';
  if (!email || type === 'sponsor_download' || type === 'quiz_lead') return;
  var name = f.first ? (f.first + (f.last ? ' ' + f.last : '')) : (f.name || f.Name || 'there');
  var messages = {
    member:           'Welcome to Squirrel Space! We\u2019re so glad you\u2019re here. Our team will follow up within 48 hours to help you find the right support.',
    coach_request:    'Your coaching request is in! We\u2019ll match you with the right coach and be in touch within 48 hours.',
    contact:          'Got your message! We\u2019ll get back to you within 48 hours.',
    reach_out:        'We received your reach-out and will be in touch within 48 hours. You\u2019re not alone.',
    employer_inquiry: 'Thank you for your interest in partnering with Squirrel Space! Our team will follow up within one business day.',
    sponsor_request:  'Thank you for your sponsorship interest! Our team will follow up within one business day to discuss next steps.',
    donation:         'Thank you for your generous gift of $' + (f.amount || '') + '! Your support makes a real difference for our community.'
  };
  var msg = messages[type] || 'Thank you for connecting with Squirrel Space! We\u2019ll be in touch soon.';
  var body = [
    'Hi ' + name + ',',
    '',
    msg,
    '',
    'With gratitude,',
    'Emily & the Squirrel Space team',
    'emily@squirrel-space.com | squirrel-space.com'
  ].join('\n');
  try {
    // GmailApp lets us set from: so the email shows as FROM emily@squirrel-space.com.
    // One-time setup required: in the Gmail account that owns this script,
    // go to Settings → Accounts and Import → "Send mail as" → Add emily@squirrel-space.com.
    GmailApp.sendEmail(email, 'We received your message \u2014 Squirrel Space', body, {
      from: NOTIFY_EMAIL,
      name: 'Squirrel Space',
      replyTo: NOTIFY_EMAIL
    });
  } catch(e) {
    // Fallback if alias not yet configured — sends from script owner's account
    MailApp.sendEmail({ to: email, replyTo: NOTIFY_EMAIL,
      name: 'Squirrel Space',
      subject: 'We received your message \u2014 Squirrel Space', body: body });
  }
}

function _json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- One-time setup: create all tabs ---------- */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  for (var type in SCHEMA) {
    var conf = SCHEMA[type];
    if (!ss.getSheetByName(conf.tab)) _makeTab(ss, conf);
  }
}

/* ---------- Weekly summary email (Monday trigger) ---------- */
function sendWeeklySummary() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  function count(tab) { var s = ss.getSheetByName(tab); return s ? Math.max(0, s.getLastRow()-1) : 0; }
  function sumCol(tab, header) {
    var s = ss.getSheetByName(tab); if (!s || s.getLastRow()<2) return 0;
    var hdr = s.getRange(1,1,1,s.getLastColumn()).getValues()[0];
    var ci = hdr.indexOf(header); if (ci<0) return 0;
    var vals = s.getRange(2,ci+1,s.getLastRow()-1,1).getValues();
    return vals.reduce(function(a,r){ var n=parseFloat(r[0]); return a+(isNaN(n)?0:n); },0);
  }
  var donTotal = sumCol('Donations','Amount');
  var body = [
    'Squirrel Space — weekly capture summary',
    'Week ending ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMM d, yyyy'),
    '',
    'New members:           ' + count('Members'),
    'Coach requests:        ' + count('CoachRequests'),
    'Contact messages:      ' + count('Contact'),
    'Reach-outs:            ' + count('ReachOut'),
    'Employer inquiries:    ' + count('EmployerInquiries'),
    'Sponsor requests:      ' + count('SponsorRequests'),
    'Sponsor downloads:     ' + count('SponsorDownloads'),
    'Donations (count):     ' + count('Donations'),
    'Donations (total $):   $' + donTotal,
    '',
    'Open the Report Trackers workbook for the full dashboard and action items.'
  ].join('\n');
  MailApp.sendEmail({ to: NOTIFY_EMAIL, cc: NOTIFY_CC,
    subject: 'Squirrel Space — weekly summary (' + count('Donations') + ' gifts, $' + donTotal + ')',
    body: body });
}

/*************************************************************************
 * SQUIRREL SPACE — Live Dashboard builder (Google Apps Script)
 *
 * Companion to CAPTURE_GoogleAppsScript.gs. It builds a "Dashboard" tab
 * INSIDE the same Google Sheet the website writes to, using live formulas
 * + charts that read straight from the raw capture tabs (Members,
 * CoachRequests, Contact, ReachOut, EmployerInquiries, SponsorRequests,
 * SponsorDownloads, Donations).
 *
 * Because every value is a formula reading those tabs, the dashboard
 * updates by itself as new submissions arrive — no copy/paste, no export.
 *
 * SETUP
 *  1. Open the SAME Apps Script project as CAPTURE_GoogleAppsScript.gs
 *     (Extensions -> Apps Script on the capture Google Sheet).
 *  2. File -> New -> Script, paste this whole file (or add to the project).
 *  3. Run buildDashboard() once. It creates/refreshes the "Dashboard" tab.
 *     Re-run any time to rebuild; the data updates live on its own.
 *
 * NOTE on the few "status" metrics: the raw capture tabs hold what the
 * forms send. Pipeline stage / closed-won $ depend on a Status you set by
 * hand — SponsorRequests has a Status column you can edit ("New" ->
 * "Won"); see SPONSOR_STATUS_WON below. Everything else is fully automatic.
 *************************************************************************/

var BRAND = { orange:'#D05F34', green:'#3E7A4F', blue:'#4E93A8', gold:'#E0BB6D',
              ink:'#2A1D10', cream:'#FBF6EF', line:'#EADFD0' };
var SPONSOR_STATUS_WON = 'Won'; // value you type in SponsorRequests!Status for a closed sponsor

function buildDashboard() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Dashboard');
  if (sh) { ss.deleteSheet(sh); }            // rebuild cleanly
  sh = ss.insertSheet('Dashboard', 0);       // make it the first tab
  sh.setHiddenGridlines(true);
  sh.getRange('A1').setValue('');            // anchor

  // ---- Title ----
  sh.getRange('B2').setValue('SQUIRREL SPACE  ·  LIVE DASHBOARD')
    .setFontFamily('Arial').setFontSize(18).setFontWeight('bold').setFontColor(BRAND.orange);
  sh.getRange('B3').setFormula(
    '="Updated "&TEXT(NOW(),"mmm d, yyyy h:mm")&"  ·  reads live from the website capture tabs"')
    .setFontColor('#6B5D4C').setFontSize(9).setFontStyle('italic');

  // ---- KPI tiles (live formulas) ----
  var kpis = [
    ['B', 'TOTAL SPONSOR LEADS',
       "=COUNTA(EmployerInquiries!A2:A)+COUNTA(SponsorRequests!A2:A)",
       "employer + sponsor requests", BRAND.orange],
    ['D', 'PIPELINE $ (EST.)',
       "=SUM(EmployerInquiries!H2:H)",
       "sum of est. value", BRAND.green],
    ['F', 'ACTIVE MEMBERS',
       "=COUNTA(Members!A2:A)",
       "member signups", BRAND.blue],
    ['H', 'DONATIONS (TOTAL)',
       '=TEXT(SUM(Donations!E2:E),"$#,##0")&"  ("&COUNTA(Donations!A2:A)&" gifts)"',
       "captured donor gifts", BRAND.gold]
  ];
  kpis.forEach(function(k){
    var c = k[0];
    sh.getRange(c+'5').setValue(k[1]).setFontSize(8).setFontWeight('bold').setFontColor('#FFFFFF')
      .setBackground(k[4]).setHorizontalAlignment('center').setWrap(true);
    sh.getRange(c+'6').setFormula(k[2]).setFontSize(20).setFontWeight('bold').setFontColor(k[4])
      .setBackground(BRAND.cream).setHorizontalAlignment('center');
    sh.getRange(c+'7').setValue(k[3]).setFontSize(8).setFontColor('#6B5D4C')
      .setBackground(BRAND.cream).setHorizontalAlignment('center');
    sh.setColumnWidth(_col(c), 150);
    sh.setColumnWidth(_col(c)+1, 14); // spacer col (C, E, G, I)
  });

  // ---- Helper tables (drive the charts; all live formulas) ----
  // Sponsors by stage (QUERY on SponsorRequests!Status, col I; empty-safe)
  sh.getRange('A22').setValue('Sponsors by stage').setFontWeight('bold').setFontColor(BRAND.ink);
  sh.getRange('A23').setFormula(
    '=IFERROR(QUERY(SponsorRequests!A1:J,"select I, count(I) where I is not null group by I order by count(I) desc label count(I) \'Count\'",1),{"No data yet",0})');

  // Members vs prospects
  var t2 = [
    ['Membership mix', ''],
    ['Members',   '=COUNTA(Members!A2:A)'],
    ['Prospects', '=COUNTA(CoachRequests!A2:A)+COUNTA(Contact!A2:A)+COUNTA(ReachOut!A2:A)']
  ];
  _putTable(sh, 22, 4, t2); // D22

  // Donations by sponsor type (QUERY; empty-safe)
  sh.getRange('G22').setValue('Donations by sponsor type').setFontWeight('bold').setFontColor(BRAND.ink);
  sh.getRange('G23').setFormula(
    '=IFERROR(QUERY(Donations!A1:J,"select D, sum(E) where D is not null group by D order by sum(E) desc label sum(E) \'Total $\'",1),{"No data yet",0})');

  // Donations by week (QUERY on ISO year-week; empty-safe)
  sh.getRange('J22').setValue('Donations by week').setFontWeight('bold').setFontColor(BRAND.ink);
  sh.getRange('J23').setFormula(
    '=IFERROR(QUERY({ARRAYFORMULA(IF(LEN(Donations!A2:A),TEXT(Donations!A2:A,"yyyy-ww"),)),Donations!E2:E},'
    + '"select Col1, sum(Col2) where Col1 is not null group by Col1 order by Col1 label sum(Col2) \'$\'"),{"No data yet",0})');

  // ---- Charts (read the live helper tables) ----
  _barChart(sh,  'A23:B30', 'Sponsors by stage',         9, 1);   // anchor row 9, col A
  _pieChart(sh,  'D23:E24', 'Members vs prospects',      9, 6);   // col F
  _barChart(sh,  'G23:H30', 'Donations by sponsor type', 15, 1);
  _colChart(sh,  'J23:K30', 'Donations by week',         15, 6);

  // ---- Footer ----
  sh.getRange('B40').setValue(
    'Squirrel Space · a 501(c)(3) nonprofit · live from website form data via Google Apps Script. '
    + 'Pipeline stage / closed-won $ use the Status column you maintain in SponsorRequests.')
    .setFontSize(8).setFontColor('#6B5D4C').setWrap(true);

  SpreadsheetApp.flush();
}

/* ---- helpers ---- */
function _col(letter){ return letter.charCodeAt(0) - 64; } // A=1
function _putTable(sh, row, col, rows){
  sh.getRange(row, col, rows.length, 2).setValues(
    rows.map(function(r){ return [r[0], '']; }));
  // write formulas/values into 2nd column
  for (var i=0;i<rows.length;i++){
    var v = rows[i][1];
    if (v === '') continue;
    var cell = sh.getRange(row+i, col+1);
    if (typeof v === 'string' && v.charAt(0)==='=') cell.setFormula(v); else cell.setValue(v);
  }
  sh.getRange(row, col, 1, 2).setFontWeight('bold').setFontColor(BRAND.ink); // header row
}
function _baseBuilder(sh, a1, title, r, c){
  return sh.newChart().addRange(sh.getRange(a1)).setPosition(r, c, 0, 0)
    .setOption('title', title).setOption('legend', {position:'none'})
    .setOption('width', 360).setOption('height', 220)
    .setOption('colors', [BRAND.orange, BRAND.green, BRAND.blue, BRAND.gold]);
}
function _barChart(sh,a1,t,r,c){ sh.insertChart(_baseBuilder(sh,a1,t,r,c).asBarChart().build()); }
function _colChart(sh,a1,t,r,c){ sh.insertChart(_baseBuilder(sh,a1,t,r,c).asColumnChart().build()); }
function _pieChart(sh,a1,t,r,c){
  sh.insertChart(_baseBuilder(sh,a1,t,r,c).asPieChart().setOption('legend',{position:'right'}).build());
}
 + (f.amount || '') + '! Your support makes a real difference for our community.'
  };
  var msg = messages[type] || 'Thank you for connecting with Squirrel Space! We’ll be in touch soon.';
  var body = [
    'Hi ' + name + ',',
    '',
    msg,
    '',
    'With gratitude,',
    'Emily & the Squirrel Space team',
    'emily@squirrel-space.com | squirrel-space.com'
  ].join('\n');
  try {
    MailApp.sendEmail({
      to: email,
      replyTo: NOTIFY_EMAIL,
      name: 'Squirrel Space',
      subject: 'We received your message — Squirrel Space',
      body: body
    });
  } catch(e) { /* non-blocking */ }
}

function _json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- One-time setup: create all tabs ---------- */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  for (var type in SCHEMA) {
    var conf = SCHEMA[type];
    if (!ss.getSheetByName(conf.tab)) _makeTab(ss, conf);
  }
}

/* ---------- Weekly summary email (Monday trigger) ---------- */
function sendWeeklySummary() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  function count(tab) { var s = ss.getSheetByName(tab); return s ? Math.max(0, s.getLastRow()-1) : 0; }
  function sumCol(tab, header) {
    var s = ss.getSheetByName(tab); if (!s || s.getLastRow()<2) return 0;
    var hdr = s.getRange(1,1,1,s.getLastColumn()).getValues()[0];
    var ci = hdr.indexOf(header); if (ci<0) return 0;
    var vals = s.getRange(2,ci+1,s.getLastRow()-1,1).getValues();
    return vals.reduce(function(a,r){ var n=parseFloat(r[0]); return a+(isNaN(n)?0:n); },0);
  }
  var donTotal = sumCol('Donations','Amount');
  var body = [
    'Squirrel Space — weekly capture summary',
    'Week ending ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMM d, yyyy'),
    '',
    'New members:           ' + count('Members'),
    'Coach requests:        ' + count('CoachRequests'),
    'Contact messages:      ' + count('Contact'),
    'Reach-outs:            ' + count('ReachOut'),
    'Employer inquiries:    ' + count('EmployerInquiries'),
    'Sponsor requests:      ' + count('SponsorRequests'),
    'Sponsor downloads:     ' + count('SponsorDownloads'),
    'Donations (count):     ' + count('Donations'),
    'Donations (total $):   $' + donTotal,
    '',
    'Open the Report Trackers workbook for the full dashboard and action items.'
  ].join('\n');
  MailApp.sendEmail({ to: NOTIFY_EMAIL, cc: NOTIFY_CC,
    subject: 'Squirrel Space — weekly summary (' + count('Donations') + ' gifts, $' + donTotal + ')',
    body: body });
}

/*************************************************************************
 * SQUIRREL SPACE — Live Dashboard builder (Google Apps Script)
 *
 * Companion to CAPTURE_GoogleAppsScript.gs. It builds a "Dashboard" tab
 * INSIDE the same Google Sheet the website writes to, using live formulas
 * + charts that read straight from the raw capture tabs (Members,
 * CoachRequests, Contact, ReachOut, EmployerInquiries, SponsorRequests,
 * SponsorDownloads, Donations).
 *
 * Because every value is a formula reading those tabs, the dashboard
 * updates by itself as new submissions arrive — no copy/paste, no export.
 *
 * SETUP
 *  1. Open the SAME Apps Script project as CAPTURE_GoogleAppsScript.gs
 *     (Extensions -> Apps Script on the capture Google Sheet).
 *  2. File -> New -> Script, paste this whole file (or add to the project).
 *  3. Run buildDashboard() once. It creates/refreshes the "Dashboard" tab.
 *     Re-run any time to rebuild; the data updates live on its own.
 *
 * NOTE on the few "status" metrics: the raw capture tabs hold what the
 * forms send. Pipeline stage / closed-won $ depend on a Status you set by
 * hand — SponsorRequests has a Status column you can edit ("New" ->
 * "Won"); see SPONSOR_STATUS_WON below. Everything else is fully automatic.
 *************************************************************************/

var BRAND = { orange:'#D05F34', green:'#3E7A4F', blue:'#4E93A8', gold:'#E0BB6D',
              ink:'#2A1D10', cream:'#FBF6EF', line:'#EADFD0' };
var SPONSOR_STATUS_WON = 'Won'; // value you type in SponsorRequests!Status for a closed sponsor

function buildDashboard() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Dashboard');
  if (sh) { ss.deleteSheet(sh); }            // rebuild cleanly
  sh = ss.insertSheet('Dashboard', 0);       // make it the first tab
  sh.setHiddenGridlines(true);
  sh.getRange('A1').setValue('');            // anchor

  // ---- Title ----
  sh.getRange('B2').setValue('SQUIRREL SPACE  ·  LIVE DASHBOARD')
    .setFontFamily('Arial').setFontSize(18).setFontWeight('bold').setFontColor(BRAND.orange);
  sh.getRange('B3').setFormula(
    '="Updated "&TEXT(NOW(),"mmm d, yyyy h:mm")&"  ·  reads live from the website capture tabs"')
    .setFontColor('#6B5D4C').setFontSize(9).setFontStyle('italic');

  // ---- KPI tiles (live formulas) ----
  var kpis = [
    ['B', 'TOTAL SPONSOR LEADS',
       "=COUNTA(EmployerInquiries!A2:A)+COUNTA(SponsorRequests!A2:A)",
       "employer + sponsor requests", BRAND.orange],
    ['D', 'PIPELINE $ (EST.)',
       "=SUM(EmployerInquiries!H2:H)",
       "sum of est. value", BRAND.green],
    ['F', 'ACTIVE MEMBERS',
       "=COUNTA(Members!A2:A)",
       "member signups", BRAND.blue],
    ['H', 'DONATIONS (TOTAL)',
       '=TEXT(SUM(Donations!E2:E),"$#,##0")&"  ("&COUNTA(Donations!A2:A)&" gifts)"',
       "captured donor gifts", BRAND.gold]
  ];
  kpis.forEach(function(k){
    var c = k[0];
    sh.getRange(c+'5').setValue(k[1]).setFontSize(8).setFontWeight('bold').setFontColor('#FFFFFF')
      .setBackground(k[4]).setHorizontalAlignment('center').setWrap(true);
    sh.getRange(c+'6').setFormula(k[2]).setFontSize(20).setFontWeight('bold').setFontColor(k[4])
      .setBackground(BRAND.cream).setHorizontalAlignment('center');
    sh.getRange(c+'7').setValue(k[3]).setFontSize(8).setFontColor('#6B5D4C')
      .setBackground(BRAND.cream).setHorizontalAlignment('center');
    sh.setColumnWidth(_col(c), 150);
    sh.setColumnWidth(_col(c)+1, 14); // spacer col (C, E, G, I)
  });

  // ---- Helper tables (drive the charts; all live formulas) ----
  // Sponsors by stage (QUERY on SponsorRequests!Status, col I; empty-safe)
  sh.getRange('A22').setValue('Sponsors by stage').setFontWeight('bold').setFontColor(BRAND.ink);
  sh.getRange('A23').setFormula(
    '=IFERROR(QUERY(SponsorRequests!A1:J,"select I, count(I) where I is not null group by I order by count(I) desc label count(I) \'Count\'",1),{"No data yet",0})');

  // Members vs prospects
  var t2 = [
    ['Membership mix', ''],
    ['Members',   '=COUNTA(Members!A2:A)'],
    ['Prospects', '=COUNTA(CoachRequests!A2:A)+COUNTA(Contact!A2:A)+COUNTA(ReachOut!A2:A)']
  ];
  _putTable(sh, 22, 4, t2); // D22

  // Donations by sponsor type (QUERY; empty-safe)
  sh.getRange('G22').setValue('Donations by sponsor type').setFontWeight('bold').setFontColor(BRAND.ink);
  sh.getRange('G23').setFormula(
    '=IFERROR(QUERY(Donations!A1:J,"select D, sum(E) where D is not null group by D order by sum(E) desc label sum(E) \'Total $\'",1),{"No data yet",0})');

  // Donations by week (QUERY on ISO year-week; empty-safe)
  sh.getRange('J22').setValue('Donations by week').setFontWeight('bold').setFontColor(BRAND.ink);
  sh.getRange('J23').setFormula(
    '=IFERROR(QUERY({ARRAYFORMULA(IF(LEN(Donations!A2:A),TEXT(Donations!A2:A,"yyyy-ww"),)),Donations!E2:E},'
    + '"select Col1, sum(Col2) where Col1 is not null group by Col1 order by Col1 label sum(Col2) \'$\'"),{"No data yet",0})');

  // ---- Charts (read the live helper tables) ----
  _barChart(sh,  'A23:B30', 'Sponsors by stage',         9, 1);   // anchor row 9, col A
  _pieChart(sh,  'D23:E24', 'Members vs prospects',      9, 6);   // col F
  _barChart(sh,  'G23:H30', 'Donations by sponsor type', 15, 1);
  _colChart(sh,  'J23:K30', 'Donations by week',         15, 6);

  // ---- Footer ----
  sh.getRange('B40').setValue(
    'Squirrel Space · a 501(c)(3) nonprofit · live from website form data via Google Apps Script. '
    + 'Pipeline stage / closed-won $ use the Status column you maintain in SponsorRequests.')
    .setFontSize(8).setFontColor('#6B5D4C').setWrap(true);

  SpreadsheetApp.flush();
}

/* ---- helpers ---- */
function _col(letter){ return letter.charCodeAt(0) - 64; } // A=1
function _putTable(sh, row, col, rows){
  sh.getRange(row, col, rows.length, 2).setValues(
    rows.map(function(r){ return [r[0], '']; }));
  // write formulas/values into 2nd column
  for (var i=0;i<rows.length;i++){
    var v = rows[i][1];
    if (v === '') continue;
    var cell = sh.getRange(row+i, col+1);
    if (typeof v === 'string' && v.charAt(0)==='=') cell.setFormula(v); else cell.setValue(v);
  }
  sh.getRange(row, col, 1, 2).setFontWeight('bold').setFontColor(BRAND.ink); // header row
}
function _baseBuilder(sh, a1, title, r, c){
  return sh.newChart().addRange(sh.getRange(a1)).setPosition(r, c, 0, 0)
    .setOption('title', title).setOption('legend', {position:'none'})
    .setOption('width', 360).setOption('height', 220)
    .setOption('colors', [BRAND.orange, BRAND.green, BRAND.blue, BRAND.gold]);
}
function _barChart(sh,a1,t,r,c){ sh.insertChart(_baseBuilder(sh,a1,t,r,c).asBarChart().build()); }
function _colChart(sh,a1,t,r,c){ sh.insertChart(_baseBuilder(sh,a1,t,r,c).asColumnChart().build()); }
function _pieChart(sh,a1,t,r,c){
  sh.insertChart(_baseBuilder(sh,a1,t,r,c).asPieChart().setOption('legend',{position:'right'}).build());
}
