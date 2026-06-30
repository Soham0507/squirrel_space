const express = require("express");
const compression = require("compression");
const path = require("path");
const fs = require("fs");
const PDFDocument = require("pdfkit");

const app = express();
const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.use(compression());
app.use(express.json());

/* ── Config endpoint — exposes non-secret config to browser JS ── */
app.get("/api/config.js", (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  res.type("application/javascript").send(
    `window.SS_GOOGLE_CLIENT_ID=${JSON.stringify(clientId)};`
  );
});

/* ── Member registry (data/users.json) ── */
const USERS_FILE = path.join(__dirname, "data", "users.json");

function loadUsers() {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, "utf8")); }
  catch (e) { return {}; }
}
function saveUsers(users) {
  fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

/* Register / update a member after Google sign-in */
app.post("/api/auth/register", (req, res) => {
  const { name, email, picture } = req.body || {};
  if (!email || !name) {
    return res.status(400).json({ ok: false, error: "name and email required" });
  }
  const users = loadUsers();
  const isNew = !users[email];
  users[email] = {
    name,
    email,
    picture: picture || "",
    provider: "google",
    firstSeen: users[email]?.firstSeen || new Date().toISOString(),
    lastSeen: new Date().toISOString(),
  };
  saveUsers(users);
  res.json({ ok: true, isNew, user: users[email] });
});

/* Look up a returning member by email */
app.get("/api/auth/me", (req, res) => {
  const { email } = req.query;
  if (!email) return res.status(400).json({ ok: false });
  const users = loadUsers();
  const user = users[email] || null;
  if (user) {
    user.lastSeen = new Date().toISOString();
    saveUsers(users);
  }
  res.json({ ok: !!user, user });
});

/* List all members (admin use — no sensitive data exposed) */
app.get("/api/members/count", (req, res) => {
  const users = loadUsers();
  res.json({ count: Object.keys(users).length });
});

/* ── Acorn Wall posts (stored in data/posts.json) ── */
const POSTS_FILE = path.join(__dirname, "data", "posts.json");

function loadPosts() {
  try { return JSON.parse(fs.readFileSync(POSTS_FILE, "utf8")); }
  catch (e) { return {}; }
}
function savePosts(posts) {
  fs.mkdirSync(path.dirname(POSTS_FILE), { recursive: true });
  fs.writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2));
}

app.get("/api/posts/:group", (req, res) => {
  const posts = loadPosts();
  res.json(posts[req.params.group] || []);
});

app.post("/api/posts/:group", (req, res) => {
  const { author, email, text } = req.body || {};
  if (!author || !text || text.trim().length < 2) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }
  if (!email) {
    return res.status(401).json({ ok: false, error: "Sign in required" });
  }
  const posts = loadPosts();
  const group = req.params.group;
  if (!posts[group]) posts[group] = [];
  const post = { author: author.trim(), text: text.trim(), time: new Date().toISOString() };
  posts[group].unshift(post);
  if (posts[group].length > 300) posts[group] = posts[group].slice(0, 300);
  savePosts(posts);
  res.json({ ok: true, post });
});

/* ── Donation PDF receipt generator ── */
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

    /* Header bar */
    doc.rect(0, 0, doc.page.width, 80).fill(ORANGE);
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(22)
      .text("Squirrel Space", 60, 26);
    doc.font("Helvetica").fontSize(11)
      .text("a 501(c)(3) nonprofit · EIN 39-3705350", 60, 52);

    /* Title */
    doc.moveDown(2);
    doc.fillColor(ORANGE).font("Helvetica-Bold").fontSize(18)
      .text("Gift Acknowledgment", { align: "center" });
    doc.fillColor(MUTED).font("Helvetica").fontSize(11)
      .text(date, { align: "center" });

    /* Divider */
    doc.moveDown(1);
    doc.moveTo(60, doc.y).lineTo(doc.page.width - 60, doc.y)
      .strokeColor(LINE).lineWidth(1).stroke();
    doc.moveDown(1);

    /* Thank you message */
    doc.fillColor(INK).font("Helvetica").fontSize(12).text(
      `Dear ${donor.name},`,
      { paragraphGap: 6 }
    );
    doc.moveDown(0.5);
    doc.text(
      `Thank you for your generous gift of $${donor.amount}${donor.frequency && donor.frequency !== "One time" ? " (" + donor.frequency + ")" : ""}. ` +
      `Your contribution makes a real and meaningful difference for our neurodivergent community. ` +
      `We are so grateful for your support.`,
      { lineGap: 4 }
    );

    if (donor.comment) {
      doc.moveDown(0.5);
      doc.fillColor(MUTED).fontSize(11).text(`Your note: "${donor.comment}"`);
    }

    /* Details box */
    doc.moveDown(1.5);
    const boxY = doc.y;
    doc.rect(60, boxY, doc.page.width - 120, 110)
      .fillAndStroke("#FBF6EF", LINE);
    doc.fillColor(ORANGE).font("Helvetica-Bold").fontSize(11)
      .text("Donation Details", 80, boxY + 14);
    doc.fillColor(INK).font("Helvetica").fontSize(11);
    const col1 = 80, col2 = 220;
    doc.text("Donor:", col1, boxY + 34).text(donor.name, col2, boxY + 34);
    doc.text("Amount:", col1, boxY + 52).text("$" + donor.amount, col2, boxY + 52);
    doc.text("Frequency:", col1, boxY + 70).text(donor.frequency || "One time", col2, boxY + 70);
    doc.text("Date:", col1, boxY + 88).text(date, col2, boxY + 88);

    /* Legal */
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

    /* Footer */
    doc.moveDown(1.5);
    doc.fillColor(ORANGE).font("Helvetica-Bold").fontSize(10)
      .text("With gratitude,", 60);
    doc.fillColor(INK).font("Helvetica").fontSize(10)
      .text("Emily Kapszukiewicz, Founder", 60)
      .text("emily@squirrel-space.com · squirrel-space.com", 60);

    doc.end();
  });
}

/* ── Internal email confirmation endpoint (uses Resend) ── */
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

app.post("/api/confirm", async (req, res) => {
  try {
    const { type, email, first, last, name, amount, frequency, comment } = req.body || {};

    if (!email || !type || type === "sponsor_download") {
      return res.json({ ok: true, skipped: true });
    }
    if (!RESEND_API_KEY) {
      return res.json({ ok: false, error: "RESEND_API_KEY not configured" });
    }

    const visitorName = first ? first + (last ? " " + last : "") : name || "there";

    let msg = MESSAGES[type] || "Thank you for connecting with Squirrel Space! We\u2019ll be in touch soon.";
    let subject = "We received your message \u2014 Squirrel Space";
    let attachments = [];

    if (type === "donation") {
      subject = `Thank you for your gift, ${visitorName} \u2014 Squirrel Space`;
      msg = `Thank you for your generous gift of $${amount || "?"}! Your support makes a real difference for our neurodivergent community.`;

      try {
        const pdfBuf = await buildDonationPdf({
          name: visitorName, amount: amount || "?",
          frequency: frequency || "One time", comment: comment || "",
        });
        attachments = [{ filename: "Squirrel-Space-Gift-Receipt.pdf", content: pdfBuf.toString("base64") }];
      } catch (pdfErr) {
        console.error("PDF generation error:", pdfErr.message);
      }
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
      return res.json({ ok: false, error: result.message || "Send failed" });
    }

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
  if (!RESEND_API_KEY) console.warn("⚠  RESEND_API_KEY not set — emails disabled");
  if (!process.env.GOOGLE_CLIENT_ID) console.warn("⚠  GOOGLE_CLIENT_ID not set — Google Sign-In in standby");
});
