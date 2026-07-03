const express = require("express");
const compression = require("compression");
const path = require("path");
const fs = require("fs");
const PDFDocument = require("pdfkit");
const { Pool } = require("pg");
const Stripe = require("stripe");

const app = express();
const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.use(compression());

/* ── PostgreSQL connection pool ── */
const db = new Pool({ connectionString: process.env.DATABASE_URL });

/* ── Stripe client (client's own Stripe account) ── */
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "";
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
const stripe = STRIPE_SECRET_KEY ? new Stripe(STRIPE_SECRET_KEY) : null;

/* Canonical public site URL — never trust the client-supplied Origin/Host
   header for building Stripe redirect URLs. Prefer the real production
   domain (squirrel-space.com) so Stripe checkout always returns donors to
   the live site, even when this code is exercised from the dev workspace. */
const SITE_URL =
  process.env.SITE_URL ||
  "https://squirrel-space.com";

/* ─────────────────────────────────────────────
   STRIPE WEBHOOK — must be registered with the raw body,
   BEFORE the global express.json() parser below.
───────────────────────────────────────────── */
app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  if (!stripe || !STRIPE_WEBHOOK_SECRET) {
    console.error("Stripe webhook received but STRIPE_WEBHOOK_SECRET is not configured");
    return res.status(500).send("Webhook not configured");
  }
  let event;
  try {
    const sig = req.headers["stripe-signature"];
    event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const md = session.metadata || {};
      const email = (session.customer_details && session.customer_details.email) || md.email;
      if (email) {
        await sendDonationReceipt({
          email,
          name: md.name || "there",
          amount: md.totalAmount || md.amount || "",
          frequency: md.frequency || "One time",
          comment: md.comment || "",
        });
      }
    }
  } catch (err) {
    console.error("Stripe webhook handling error:", err.message);
  }

  res.json({ received: true });
});

app.use(express.json());

/* ── Config endpoint — exposes non-secret config to browser JS ── */
app.get("/api/config.js", (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  res.type("application/javascript").send(
    `window.SS_GOOGLE_CLIENT_ID=${JSON.stringify(clientId)};`
  );
});

/* ─────────────────────────────────────────────
   STRIPE CHECKOUT — donations
───────────────────────────────────────────── */
app.post("/api/create-checkout-session", async (req, res) => {
  if (!stripe) {
    return res.status(500).json({ ok: false, error: "Stripe is not configured (missing STRIPE_SECRET_KEY)" });
  }
  try {
    const { amount, frequency, name, email, sponsorType, comment, coverFees } = req.body || {};
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ ok: false, error: "A valid donation amount is required" });
    }

    /* Mirror the client-side fee estimate (ssUpdateFees) so the amount charged
       matches what the donor saw when they checked "cover transaction fees". */
    const feeAmount = /^y/i.test(coverFees || "") ? parsedAmount * 0.029 + 0.3 : 0;
    const totalAmount = Math.round((parsedAmount + feeAmount) * 100) / 100;

    const isRecurring = /month/i.test(frequency || "");
    const description = [sponsorType, comment].filter(Boolean).join(" — ") || "Donation to Squirrel Space";

    const metadata = {
      name: name || "",
      email: email || "",
      sponsorType: sponsorType || "",
      comment: comment || "",
      frequency: frequency || "One time",
      amount: String(parsedAmount),
      coverFees: coverFees || "No",
      totalAmount: String(totalAmount),
    };

    const sessionParams = {
      mode: isRecurring ? "subscription" : "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: Math.round(totalAmount * 100),
            product_data: {
              name: isRecurring ? "Monthly Donation to Squirrel Space" : "Donation to Squirrel Space",
              description,
            },
            ...(isRecurring ? { recurring: { interval: "month" } } : {}),
          },
          quantity: 1,
        },
      ],
      success_url: `${SITE_URL}/donate.html?donation=success`,
      cancel_url: `${SITE_URL}/donate.html?donation=cancelled`,
      metadata,
      ...(isRecurring ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
    };
    if (email) sessionParams.customer_email = email;

    const session = await stripe.checkout.sessions.create(sessionParams);
    res.json({ ok: true, url: session.url });
  } catch (err) {
    console.error("create-checkout-session error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ─────────────────────────────────────────────
   MEMBER REGISTRY  (PostgreSQL: members table)
───────────────────────────────────────────── */

/* Register / update a member after Google sign-in */
app.post("/api/auth/register", async (req, res) => {
  const { name, email, picture } = req.body || {};
  if (!email || !name) {
    return res.status(400).json({ ok: false, error: "name and email required" });
  }
  try {
    const result = await db.query(
      `INSERT INTO members (email, name, picture, provider, first_seen, last_seen)
       VALUES ($1, $2, $3, 'google', NOW(), NOW())
       ON CONFLICT (email) DO UPDATE
         SET name      = EXCLUDED.name,
             picture   = EXCLUDED.picture,
             last_seen = NOW()
       RETURNING *, (xmax = 0) AS is_new`,
      [email.toLowerCase(), name, picture || ""]
    );
    const row = result.rows[0];
    res.json({
      ok: true,
      isNew: row.is_new,
      user: {
        email: row.email,
        name: row.name,
        picture: row.picture,
        provider: row.provider,
        firstSeen: row.first_seen,
        lastSeen: row.last_seen,
      },
    });
  } catch (err) {
    console.error("register error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* Returning visitor ping — refreshes last_seen */
app.get("/api/auth/me", async (req, res) => {
  const email = (req.query.email || "").toLowerCase();
  if (!email) return res.status(400).json({ ok: false });
  try {
    const result = await db.query(
      `UPDATE members SET last_seen = NOW()
       WHERE email = $1
       RETURNING email, name, picture, provider, first_seen, last_seen`,
      [email]
    );
    if (!result.rows.length) return res.json({ ok: false, user: null });
    const row = result.rows[0];
    res.json({
      ok: true,
      user: {
        email: row.email,
        name: row.name,
        picture: row.picture,
        provider: row.provider,
        firstSeen: row.first_seen,
        lastSeen: row.last_seen,
      },
    });
  } catch (err) {
    console.error("me error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* Member count */
app.get("/api/members/count", async (req, res) => {
  try {
    const result = await db.query("SELECT COUNT(*) AS count FROM members");
    res.json({ count: parseInt(result.rows[0].count, 10) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ─────────────────────────────────────────────
   ACORN WALL  (PostgreSQL: wall_posts table)
───────────────────────────────────────────── */

const ALLOWED_GROUPS = [
  "general", "bookclub", "acorn-exchange",
  "tech-tools", "suggested-resources", "hometown-heroes",
];

app.get("/api/posts/:group", async (req, res) => {
  const group = req.params.group;
  if (!ALLOWED_GROUPS.includes(group)) {
    return res.status(400).json({ ok: false, error: "Unknown group" });
  }
  try {
    const result = await db.query(
      `SELECT author, body AS text, created_at AS time
       FROM wall_posts WHERE group_id = $1
       ORDER BY created_at DESC LIMIT 300`,
      [group]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("posts get error:", err.message);
    res.status(500).json([]);
  }
});

app.get("/api/posts-recent", async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 6, 20);
  try {
    const result = await db.query(
      `SELECT author, group_id, body AS text, created_at AS time
       FROM wall_posts WHERE group_id = ANY($1)
       ORDER BY created_at DESC LIMIT $2`,
      [ALLOWED_GROUPS, limit]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("posts-recent get error:", err.message);
    res.status(500).json([]);
  }
});

app.post("/api/posts/:group", async (req, res) => {
  const group = req.params.group;
  if (!ALLOWED_GROUPS.includes(group)) {
    return res.status(400).json({ ok: false, error: "Unknown group" });
  }
  const { author, email, text } = req.body || {};
  if (!author || !text || text.trim().length < 2) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }
  if (!email) {
    return res.status(401).json({ ok: false, error: "Sign in required" });
  }
  try {
    /* Verify the poster is a registered member */
    const member = await db.query(
      "SELECT email FROM members WHERE email = $1",
      [email.toLowerCase()]
    );
    if (!member.rows.length) {
      return res.status(401).json({ ok: false, error: "Account not found. Please sign in again." });
    }
    const result = await db.query(
      `INSERT INTO wall_posts (group_id, author, email, body)
       VALUES ($1, $2, $3, $4)
       RETURNING author, body AS text, created_at AS time`,
      [group, author.trim(), email.toLowerCase(), text.trim()]
    );
    res.json({ ok: true, post: result.rows[0] });
  } catch (err) {
    console.error("posts post error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ─────────────────────────────────────────────
   DONATION PDF RECEIPT
───────────────────────────────────────────── */
function buildDonationPdf(donor) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 60 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const ORANGE = "#D05F34";
    const INK = "#2A1D10";
    const MUTED = "#6B5D4C";
    const LINE = "#EADFD0";
    const date = new Date().toLocaleDateString("en-US", {
      year: "numeric", month: "long", day: "numeric",
    });

    doc.rect(0, 0, doc.page.width, 80).fill(ORANGE);
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(22)
      .text("Squirrel Space", 60, 26);
    doc.font("Helvetica").fontSize(11)
      .text("a 501(c)(3) nonprofit · EIN 39-3705350", 60, 52);

    doc.moveDown(2);
    doc.fillColor(ORANGE).font("Helvetica-Bold").fontSize(18)
      .text("Gift Acknowledgment", { align: "center" });
    doc.fillColor(MUTED).font("Helvetica").fontSize(11)
      .text(date, { align: "center" });

    doc.moveDown(1);
    doc.moveTo(60, doc.y).lineTo(doc.page.width - 60, doc.y)
      .strokeColor(LINE).lineWidth(1).stroke();
    doc.moveDown(1);

    doc.fillColor(INK).font("Helvetica").fontSize(12)
      .text(`Dear ${donor.name},`, { paragraphGap: 6 });
    doc.moveDown(0.5);
    doc.text(
      `Thank you for your generous gift of $${donor.amount}` +
      `${donor.frequency && donor.frequency !== "One time" ? " (" + donor.frequency + ")" : ""}. ` +
      `Your contribution makes a real and meaningful difference for our neurodivergent community. ` +
      `We are so grateful for your support.`,
      { lineGap: 4 }
    );

    if (donor.comment) {
      doc.moveDown(0.5);
      doc.fillColor(MUTED).fontSize(11).text(`Your note: "${donor.comment}"`);
    }

    doc.moveDown(1.5);
    const boxY = doc.y;
    doc.rect(60, boxY, doc.page.width - 120, 110).fillAndStroke("#FBF6EF", LINE);
    doc.fillColor(ORANGE).font("Helvetica-Bold").fontSize(11).text("Donation Details", 80, boxY + 14);
    doc.fillColor(INK).font("Helvetica").fontSize(11);
    doc.text("Donor:", 80, boxY + 34).text(donor.name, 220, boxY + 34);
    doc.text("Amount:", 80, boxY + 52).text("$" + donor.amount, 220, boxY + 52);
    doc.text("Frequency:", 80, boxY + 70).text(donor.frequency || "One time", 220, boxY + 70);
    doc.text("Date:", 80, boxY + 88).text(date, 220, boxY + 88);

    doc.moveDown(5.5);
    doc.moveTo(60, doc.y).lineTo(doc.page.width - 60, doc.y)
      .strokeColor(LINE).lineWidth(1).stroke();
    doc.moveDown(0.8);
    doc.fillColor(MUTED).font("Helvetica").fontSize(9).text(
      "No goods or services were provided in exchange for this charitable contribution. " +
      "Please retain this letter as your official receipt for tax purposes. " +
      "Squirrel Space is a 501(c)(3) nonprofit organization — EIN 39-3705350.",
      60, doc.y, { lineGap: 3 }
    );

    doc.moveDown(1.5);
    doc.fillColor(ORANGE).font("Helvetica-Bold").fontSize(10).text("With gratitude,", 60);
    doc.fillColor(INK).font("Helvetica").fontSize(10)
      .text("Emily Kapszukiewicz, Founder", 60)
      .text("emily@squirrel-space.com · squirrel-space.com", 60);

    doc.end();
  });
}

/* ─────────────────────────────────────────────
   EMAIL CONFIRMATION  (Resend)
───────────────────────────────────────────── */
const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
const FROM = "Squirrel Space <emily@squirrel-space.com>";

const MESSAGES = {
  member: "Welcome to Squirrel Space! We\u2019re so glad you\u2019re here. Our team will follow up within 48 hours to help you find the right support.",
  coach_request: "Your coaching request is in! We\u2019ll match you with the right coach and be in touch within 48 hours.",
  contact: "Got your message! We\u2019ll get back to you within 48 hours.",
  reach_out: "We received your reach-out and will be in touch within 48 hours. You\u2019re not alone.",
  employer_inquiry: "Thank you for your interest in partnering with Squirrel Space! Our team will follow up within one business day.",
  sponsor_request: "Thank you for your sponsorship interest! Our team will follow up within one business day to discuss next steps.",
  donation: "Thank you for your generous gift! Your support makes a real difference for our community.",
};

/* Shared donation receipt sender — invoked ONLY after Stripe confirms a real
   payment succeeded (via the /api/stripe/webhook handler above), never on
   form submission, so donors are never emailed a "thank you for your gift"
   receipt for a payment that hasn't actually happened yet. */
async function sendDonationReceipt({ email, name, amount, frequency, comment }) {
  if (!email) return { ok: false, error: "Missing donor email" };
  if (!RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY not configured" };

  const visitorName = name || "there";
  const subject = `Thank you for your gift, ${visitorName} \u2014 Squirrel Space`;
  const msg = `Thank you for your generous gift of $${amount || "?"}! Your support makes a real difference for our neurodivergent community.`;
  let attachments = [];
  try {
    const pdfBuf = await buildDonationPdf({
      name: visitorName, amount: amount || "?",
      frequency: frequency || "One time", comment: comment || "",
    });
    attachments = [{ filename: "Squirrel-Space-Gift-Receipt.pdf", content: pdfBuf.toString("base64") }];
  } catch (pdfErr) {
    console.error("PDF generation error:", pdfErr.message);
  }

  const body = [
    `Hi ${visitorName},`, "", msg, "",
    "With gratitude,",
    "Emily & the Squirrel Space team",
    "emily@squirrel-space.com | squirrel-space.com",
  ].join("\n");

  const payload = { from: FROM, to: [email], reply_to: "emily@squirrel-space.com", subject, text: body };
  if (attachments.length) payload.attachments = attachments;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    console.error("Resend error:", result);
    return { ok: false, error: result.message || "Send failed" };
  }
  return { ok: true };
}

app.post("/api/confirm", async (req, res) => {
  try {
    const { type, email, first, last, name, amount, frequency, comment } = req.body || {};
    if (!email || !type || type === "sponsor_download") {
      return res.json({ ok: true, skipped: true });
    }
    if (type === "donation") {
      /* Donation receipts now fire from the Stripe webhook once payment is
         actually confirmed — see /api/stripe/webhook and sendDonationReceipt. */
      return res.json({ ok: true, skipped: true, reason: "donation receipts are sent after Stripe confirms payment" });
    }
    if (!RESEND_API_KEY) {
      return res.json({ ok: false, error: "RESEND_API_KEY not configured" });
    }

    const visitorName = first ? first + (last ? " " + last : "") : name || "there";
    const msg = MESSAGES[type] || "Thank you for connecting with Squirrel Space! We\u2019ll be in touch soon.";
    const subject = "We received your message \u2014 Squirrel Space";

    const body = [
      `Hi ${visitorName},`, "", msg, "",
      "With gratitude,",
      "Emily & the Squirrel Space team",
      "emily@squirrel-space.com | squirrel-space.com",
    ].join("\n");

    const payload = { from: FROM, to: [email], reply_to: "emily@squirrel-space.com", subject, text: body };

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok) {
      console.error("Resend error:", result);
      return res.json({ ok: false, error: result.message || "Send failed" });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Confirm email error:", err.message);
    res.json({ ok: false, error: err.message });
  }
});

/* ── Static files ── */
app.use(
  express.static(PUBLIC_DIR, {
    extensions: ["html"],
    setHeaders: (res) => {
      if (process.env.NODE_ENV !== "production") {
        res.setHeader("Cache-Control", "no-store");
      }
    },
  })
);

app.use((req, res) => {
  if (req.accepts("html")) {
    return res.status(404).sendFile(path.join(PUBLIC_DIR, "home.html"));
  }
  res.status(404).type("txt").send("Not found");
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Squirrel Space running on http://0.0.0.0:${PORT}`);
  if (!RESEND_API_KEY)         console.warn("⚠  RESEND_API_KEY not set — emails disabled");
  if (!process.env.GOOGLE_CLIENT_ID) console.warn("⚠  GOOGLE_CLIENT_ID not set — Google Sign-In in standby");
});
