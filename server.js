const express = require("express");
const compression = require("compression");
const path = require("path");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.use(compression());
app.use(express.json());

/* ── Internal email confirmation endpoint ── */
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const FROM_NAME = "Squirrel Space";
const FROM_ADDR = process.env.SMTP_USER || "emily@squirrel-space.com";

function makeTransport() {
  if (!SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

const MESSAGES = {
  member:
    "Welcome to Squirrel Space! We\u2019re so glad you\u2019re here. Our team will follow up within 48 hours to help you find the right support.",
  coach_request:
    "Your coaching request is in! We\u2019ll match you with the right coach and be in touch within 48 hours.",
  contact: "Got your message! We\u2019ll get back to you within 48 hours.",
  reach_out:
    "We received your reach-out and will be in touch within 48 hours. You\u2019re not alone.",
  employer_inquiry:
    "Thank you for your interest in partnering with Squirrel Space! Our team will follow up within one business day.",
  sponsor_request:
    "Thank you for your sponsorship interest! Our team will follow up within one business day to discuss next steps.",
  donation:
    "Thank you for your generous gift! Your support makes a real difference for our community.",
};

app.post("/api/confirm", async (req, res) => {
  try {
    const { type, email, first, last, name, amount } = req.body || {};

    if (!email || !type || type === "sponsor_download") {
      return res.json({ ok: true, skipped: true });
    }

    const transport = makeTransport();
    if (!transport) {
      return res.json({ ok: false, error: "SMTP not configured" });
    }

    const visitorName = first
      ? first + (last ? " " + last : "")
      : name || "there";

    let msg =
      MESSAGES[type] ||
      "Thank you for connecting with Squirrel Space! We\u2019ll be in touch soon.";
    if (type === "donation" && amount) {
      msg = `Thank you for your generous gift of $${amount}! Your support makes a real difference for our community.`;
    }

    const body = [
      `Hi ${visitorName},`,
      "",
      msg,
      "",
      "With gratitude,",
      "Emily & the Squirrel Space team",
      "emily@squirrel-space.com | squirrel-space.com",
    ].join("\n");

    await transport.sendMail({
      from: `"${FROM_NAME}" <${FROM_ADDR}>`,
      to: email,
      replyTo: FROM_ADDR,
      subject: "We received your message \u2014 Squirrel Space",
      text: body,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("Confirm email error:", err.message);
    res.json({ ok: false, error: err.message });
  }
});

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
  console.log(`Squirrel Space site running on http://0.0.0.0:${PORT}`);
  if (!SMTP_USER || !SMTP_PASS) {
    console.warn(
      "⚠  SMTP_USER / SMTP_PASS not set — confirmation emails disabled"
    );
  }
});
