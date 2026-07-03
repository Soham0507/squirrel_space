---
name: Stripe with a client-owned (non-Replit) account
description: How to wire up Stripe when the Stripe account belongs to the user's client, not the Replit workspace/connector
---

When a user says the Stripe account belongs to their client (an external business), do not use Replit's
managed Stripe connector/integration flow. Instead:

- Request the client's own `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` directly as env secrets.
- Use the plain `stripe` npm package (`new Stripe(process.env.STRIPE_SECRET_KEY)`), not
  `stripe-replit-sync` or connector-based product/price sync helpers.
- For donation-style flows (donor picks an arbitrary amount), build Checkout Sessions with inline
  `price_data` (dynamic unit_amount) rather than pre-created Stripe Products/Prices — there's no fixed
  catalog to sync.
- Never build redirect URLs (success_url/cancel_url) from the client-supplied `Origin`/`Host` header —
  those are attacker-controllable. Use a canonical server-side base URL (e.g. derived from
  `REPLIT_DEV_DOMAIN` or an explicit `SITE_URL` env var) instead.
- To confirm a payment actually succeeded (not just that checkout was initiated), create a webhook
  endpoint (`stripe.webhookEndpoints.create` via the API, using the same secret key) pointed at
  `<public-url>/api/webhook-path`, listening for `checkout.session.completed`. The API call returns a
  one-time signing secret (`endpoint.secret`) — this can't be re-fetched later, so request it from the
  user immediately as a new secret (e.g. `STRIPE_WEBHOOK_SECRET`) right after creating the endpoint.
- The webhook route must use `express.raw({type:'application/json'})` and be registered *before*
  `app.use(express.json())` in the middleware chain, or Stripe's signature verification
  (`stripe.webhooks.constructEvent`) will fail because the body was already parsed to an object.
- Put donor metadata (name, email, comment, computed total incl. any "cover fees" amount) into the
  Checkout Session's `metadata` (and `payment_intent_data.metadata` / `subscription_data.metadata` for
  the underlying charge/subscription) so the webhook handler can build a receipt without needing any new
  DB table — Stripe's own session/customer objects are the source of truth.
- Gate any pre-existing "send receipt on form submit" logic to skip for the donation type once the
  webhook takes over — otherwise donors get a "thank you for your gift" email/PDF before payment is
  confirmed (or even if they abandon checkout).

**Why:** These are the concrete failure modes hit while wiring Stripe donations for a client-owned
account: wrong SDK path, forged redirect URLs via Origin spoofing, webhook body-parsing order bugs, and
emailing "thank you" receipts before payment actually clears.

**How to apply:** Any task involving a client's own Stripe account for arbitrary-amount payments
(donations, tips, custom invoices) should follow this pattern end-to-end, including the webhook step —
"just create a checkout session and redirect" is not sufficient if the flow claims payment success
downstream (emails, DB writes, unlocking content).
