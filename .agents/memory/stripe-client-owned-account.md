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

**Why:** The generic Stripe skill defaults to Replit's own connector/managed keys, which would create
sessions under the wrong Stripe account entirely if the business relationship is with an external client.

**How to apply:** Confirm whose Stripe account is in play before choosing connector vs. raw secret keys.
If ambiguous, ask the user directly — this determines which credentials and SDK path are correct.
