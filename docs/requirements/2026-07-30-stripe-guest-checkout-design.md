# Stripe Embedded Guest Checkout Design

**Date:** 2026-07-30  
**Status:** Approved  
**Decision owner:** User  
**Contract target:** v2

## Goal

Enable a production Stripe Embedded Checkout flow for both guests and signed-in
customers. A shopper must be able to open a product, add an in-stock variant to
the cart, visit `/checkout`, enter contact, United States shipping, tax, and
payment details inside Stripe, pay in USD, and receive an order confirmation.

## Confirmed commercial rules

- Currency is USD only.
- Shipping destinations are restricted to the United States.
- Standard shipping is $7.95 when the merchandise subtotal is below $50.00.
- Standard shipping is free when the merchandise subtotal is at least $50.00.
- Stripe Automatic Tax is enabled.
- The checkout is embedded on `/checkout`.
- The site-owned order summary remains visible beside the embedded checkout.
- An empty cart displays the exact message `Your cart is empty`.
- Successful payment returns to a site-owned success page.
- Order notifications are sent to the support mailbox and a confirmation is sent
  to the customer email collected by Stripe.

## Architecture decision: Option A

The application database remains the catalog and order source of truth. The
browser sends only cart actions; the server reloads product names, USD prices,
stock, and quantities from PostgreSQL before creating a Stripe Checkout Session.
No Stripe Product or Price catalog synchronization is required.

Stripe Checkout Sessions are created with `ui_mode=embedded`, Automatic Tax,
United States shipping-address collection, and exactly one server-selected
shipping option. A signed Stripe webhook is the authority for payment completion.
The redirect page is informative and never creates or confirms an order.

## Guest identity and cart

The application issues an opaque random guest-cart token in an HttpOnly,
Secure-in-production, SameSite=Lax cookie. Only a SHA-256 hash is stored in the
database. A cart belongs to either one user or one guest token, never both.

Cart API routes accept either the existing authenticated user or the guest cookie.
Guest access is limited to the cart addressed by that cookie. Item identifiers
are always rechecked against the resolved cart before update or removal.

When a signed-in user uses the cart, the existing user cart behavior is retained.
Automatic guest-to-user cart merging is outside this change because it is not
required for guest checkout and would introduce conflict rules unrelated to the
payment path.

## Checkout session creation

`POST /api/checkout/session`:

1. Resolve the authenticated or guest cart.
2. Reject an empty cart, non-USD data, inactive products, insufficient stock,
   mixed currencies, or quantities outside 1–99.
3. Build Stripe `line_items` from current database snapshots using `price_data`.
4. Select free shipping for a subtotal of at least 5000 cents; otherwise select
   a 795-cent standard shipping rate.
5. Create an Embedded Checkout Session with:
   - payment mode;
   - Automatic Tax enabled;
   - billing address collection as required;
   - shipping address restricted to `US`;
   - customer email collection;
   - `return_url` ending in
     `/checkout/return?session_id={CHECKOUT_SESSION_ID}`;
   - metadata containing only non-sensitive internal cart references.
6. Return only the Checkout Session client secret to the browser.

The endpoint uses a deterministic idempotency key for the active cart snapshot so
retries do not create duplicate sessions for the same unchanged cart.

## Order finalization

`POST /api/stripe/webhook` verifies the raw request body with
`STRIPE_WEBHOOK_SECRET`. On `checkout.session.completed` with
`payment_status=paid`, a database transaction:

1. locks and reloads the referenced cart and variants;
2. rejects inconsistent currency or quantities;
3. creates one `CONFIRMED` order keyed uniquely by Stripe Checkout Session ID;
4. snapshots customer email, Stripe-collected shipping address, subtotal,
   shipping, tax, total, and each item;
5. decrements stock once;
6. clears the fulfilled cart.

Repeated webhook delivery returns success without creating another order or
deducting stock again. Email delivery happens after the transaction and an email
failure never reverses a paid order; failures are logged without message content
or credentials.

Guest orders have a null `userId` and retain the customer email and shipping
snapshot. Signed-in orders retain the user relation. Account order history remains
authenticated and shows only orders belonging to that user.

## Return status

`GET /api/checkout/session/{sessionId}` retrieves the Stripe session on the
server, confirms that its metadata belongs to the requesting guest cookie or
authenticated user, and returns a safe status DTO. The return page shows paid,
processing, failed, or incomplete states. It never trusts query parameters beyond
using the session ID for a server-side lookup.

## Frontend behavior

- `/cart` loads for guests and authenticated users.
- Product-detail Add to Cart works without login.
- `/checkout` loads the cart first.
- Empty cart: exact `Your cart is empty` state with a link to products.
- Non-empty cart: embedded Stripe frame on the left and the existing order
  summary on the right.
- The summary displays merchandise subtotal, `$7.95` or `Free` shipping, and a
  note that tax is calculated by Stripe. The authoritative final total is inside
  Stripe after address-based tax calculation.
- Loading and dependency-failure states remain actionable and do not expose
  internal error details.

## Email

The server calls Brevo's transactional-email API using a server-only key. The
sender is `support@jasnguyquaventa.com`. After a paid order is stored:

- support receives the order number, totals, purchased items, customer email, and
  shipping address;
- the customer receives the order number, totals, purchased items, and support
  contact.

## Security and privacy

- Stripe secret and webhook keys, Brevo key, database URL, and other credentials
  exist only in the production environment file.
- The publishable Stripe key may be exposed to the browser through a public
  environment variable, but is still not committed with a real value.
- All prices and shipping rules are server-controlled.
- Webhook signatures are mandatory.
- Logs and API responses exclude secrets, raw payment data, and full addresses.
- Card data never passes through the application server.

## Acceptance criteria

1. A new browser session can add an in-stock product to its cart without logging
   in and retains the cart across page navigation.
2. The cart API prevents one guest from changing another guest's cart item.
3. `/checkout` displays `Your cart is empty` for an empty guest cart.
4. A non-empty cart mounts Stripe Embedded Checkout and preserves the right-side
   order summary.
5. Checkout accepts USD, collects only a United States shipping address, enables
   Automatic Tax, and applies $7.95 below $50 or free shipping at/above $50.
6. A valid paid webhook creates exactly one confirmed order, decrements stock
   exactly once, clears the cart, and triggers both notification emails.
7. Invalid webhook signatures and forged session-status access are rejected.
8. Product, guest add-to-cart, cart, checkout-session creation, embedded frame
   mounting, and return-state behavior pass automated browser validation.
9. Production health checks, existing catalog/account/admin flows, lint,
   typecheck, unit tests, E2E tests, secret scan, and build all pass before
   deployment.

## Production verification boundary

Automated production verification will create and mount a real-mode Checkout
Session but will not submit a real card charge. A charge in Stripe live mode
requires an intentional real payment by the account owner. Webhook correctness is
verified independently with signed fixtures/tests and the registered live
endpoint configuration.
