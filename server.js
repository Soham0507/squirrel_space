const express = require("express");
const compression = require("compression");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.use(compression());
app.use(express.json());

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
  const { author, text } = req.body || {};
  if (!author || !text || text.trim().length < 2) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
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

/* ── Internal email confirmation endpoint (uses Resend — no Gmail login needed) ── */
const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
const FROM = "Squirrel Space <emily@squirrel-space.com>";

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

    if (!RESEND_API_KEY) {
      return res.json({ ok: false, error: "RESEND_API_KEY not configured" });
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

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [email],
        reply_to: "emily@squirrel-space.com",
        subject: "We received your message \u2014 Squirrel Space",
        text: body,
      }),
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
  if (!RESEND_API_KEY) {
    console.warn("⚠  RESEND_API_KEY not set — confirmation emails disabled");
  }
});
