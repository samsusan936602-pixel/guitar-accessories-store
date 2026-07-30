# Stripe Embedded Guest Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver and deploy a USD-only Stripe Embedded Checkout that supports guest carts, US-only shipping, Automatic Tax, paid-order creation, and Brevo notifications.

**Architecture:** PostgreSQL remains the catalog and order source of truth. An opaque HttpOnly cookie identifies guest carts, the server creates Stripe Checkout Sessions from current database snapshots, and a signed webhook transaction is the only path that confirms an order and deducts stock.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 7/PostgreSQL, Stripe Checkout Sessions, Stripe React, Brevo transactional email, Vitest, Playwright

---

## File map

- `openapi.yaml`: contract v2 cart, checkout-session, webhook, and status routes.
- `feature-matrix.yaml`, `project-manifest.yaml`: mark guest cart and payment live and advance contract metadata.
- `prisma/schema.prisma`, `prisma/migrations/20260730_stripe_guest_checkout/migration.sql`: guest cart and Stripe order persistence.
- `src/lib/server/cart-owner.ts`: authenticated-or-guest identity resolution and cookie issuance.
- `src/server/services/cart.service.ts`: owner-scoped cart operations.
- `src/lib/server/stripe.ts`: lazy server-only Stripe client.
- `src/lib/server/checkout-rules.ts`: USD and shipping calculations.
- `src/server/services/checkout.service.ts`: session creation, safe status, and paid-order transaction.
- `src/server/services/email.service.ts`: Brevo order notifications.
- `src/app/api/checkout/session/route.ts`: create Embedded Checkout Session.
- `src/app/api/checkout/session/[sessionId]/route.ts`: owner-bound session status.
- `src/app/api/stripe/webhook/route.ts`: raw-body signature verification and event dispatch.
- `src/app/api/cart/**`: use the shared cart-owner resolver.
- `src/lib/client/api.ts`, `src/lib/client/types.ts`: checkout client DTOs.
- `src/app/cart/page.tsx`: remove login gate.
- `src/app/checkout/page.tsx`: embed Stripe and retain the site summary.
- `src/app/checkout/return/page.tsx`: payment return status.
- `src/components/cart/CartSummary.tsx`: shipping and tax presentation.
- `test/frontend/checkout-rules.test.ts`: deterministic commercial-rule tests.
- `test/frontend/stripe-checkout-contract.test.ts`: source-level security and integration checks.
- `test/e2e/guest-checkout.spec.ts`: product-to-embedded-checkout browser flow.
- `.env.example`: names and descriptions of required environment variables only.
- `reports/stripe-checkout-qa-2026-07-30.md`: redacted QA evidence.
- `docs/agent-memory/current-state.yaml`: verified production facts after deployment.

### Task 1: Freeze contract v2

**Files:**
- Modify: `openapi.yaml`
- Modify: `feature-matrix.yaml`
- Modify: `project-manifest.yaml`

- [ ] **Step 1: Add contract routes and schemas**

Define public-cookie-capable cart routes, `POST /api/checkout/session`,
`GET /api/checkout/session/{sessionId}`, and `POST /api/stripe/webhook`.
The session creation response must be:

```yaml
CheckoutSession:
  type: object
  required: [clientSecret, publishableKey]
  properties:
    clientSecret: { type: string }
    publishableKey: { type: string }
```

The safe status response must contain only:

```yaml
CheckoutStatus:
  type: object
  required: [status, paymentStatus, orderId]
  properties:
    status: { type: string, enum: [open, complete, expired] }
    paymentStatus: { type: string, enum: [paid, unpaid, no_payment_required] }
    orderId: { type: [string, "null"] }
```

- [ ] **Step 2: Mark features live**

Update `FEAT-CART-001` to claim authenticated and guest persistence. Update
`FEAT-PAYMENT-001` to `live`, list `/checkout`, `/checkout/return`, and the three
API paths, and list email/address PII.

- [ ] **Step 3: Validate and commit the contract**

Run:

```powershell
npx --yes @redocly/cli lint openapi.yaml
git diff --check
```

Expected: OpenAPI has no errors and diff check exits 0.

Commit:

```powershell
git add openapi.yaml feature-matrix.yaml project-manifest.yaml
git commit -m "docs(architect): freeze Stripe checkout contract v2"
```

### Task 2: Add dependencies and failing rule tests

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `test/frontend/checkout-rules.test.ts`
- Create: `src/lib/server/checkout-rules.ts`

- [ ] **Step 1: Install supported Stripe packages**

Run:

```powershell
npm install stripe @stripe/stripe-js @stripe/react-stripe-js
```

Expected: the three packages appear in dependencies and npm audit does not report
a production critical vulnerability.

- [ ] **Step 2: Write the failing commercial-rule test**

```ts
import { describe, expect, it } from "vitest";
import {
  FREE_SHIPPING_THRESHOLD_MINOR,
  STANDARD_SHIPPING_MINOR,
  shippingMinorForSubtotal,
} from "../../src/lib/server/checkout-rules";

describe("checkout rules", () => {
  it("charges 795 cents below 5000 cents", () => {
    expect(STANDARD_SHIPPING_MINOR).toBe(795);
    expect(shippingMinorForSubtotal(4999)).toBe(795);
  });

  it("is free from 5000 cents", () => {
    expect(FREE_SHIPPING_THRESHOLD_MINOR).toBe(5000);
    expect(shippingMinorForSubtotal(5000)).toBe(0);
  });
});
```

- [ ] **Step 3: Run the test and observe RED**

Run:

```powershell
npx vitest run test/frontend/checkout-rules.test.ts
```

Expected: FAIL because `checkout-rules.ts` does not yet export the constants.

- [ ] **Step 4: Implement the rule**

```ts
export const CHECKOUT_CURRENCY = "USD";
export const FREE_SHIPPING_THRESHOLD_MINOR = 5_000;
export const STANDARD_SHIPPING_MINOR = 795;

export function shippingMinorForSubtotal(subtotalMinor: number): number {
  return subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR
    ? 0
    : STANDARD_SHIPPING_MINOR;
}
```

- [ ] **Step 5: Run GREEN and commit**

Run:

```powershell
npx vitest run test/frontend/checkout-rules.test.ts
npm run typecheck
```

Expected: both exit 0.

Commit:

```powershell
git add package.json package-lock.json src/lib/server/checkout-rules.ts test/frontend/checkout-rules.test.ts
git commit -m "chore(controller): add Stripe checkout dependencies"
```

### Task 3: Persist guest carts and paid-order metadata

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260730_stripe_guest_checkout/migration.sql`

- [ ] **Step 1: Add nullable guest ownership**

Change `Cart.userId` and its relation to nullable, add unique nullable
`guestTokenHash`, and add a SQL check constraint:

```sql
ALTER TABLE "Cart"
  ADD COLUMN "guestTokenHash" TEXT;
ALTER TABLE "Cart"
  ALTER COLUMN "userId" DROP NOT NULL;
CREATE UNIQUE INDEX "Cart_guestTokenHash_key" ON "Cart"("guestTokenHash");
ALTER TABLE "Cart"
  ADD CONSTRAINT "Cart_exactly_one_owner_check"
  CHECK ((CASE WHEN "userId" IS NULL THEN 0 ELSE 1 END) +
         (CASE WHEN "guestTokenHash" IS NULL THEN 0 ELSE 1 END) = 1);
```

- [ ] **Step 2: Add checkout records and guest-compatible orders**

Add `CheckoutRecord` with internal ID, nullable unique Stripe session ID,
owner key, cart ID, cart fingerprint, snapshot JSON, amounts, status, and
timestamps. Change `Order.userId` to nullable and add `customerEmail`,
`stripeCheckoutSessionId` unique, `shippingMinor`, and `taxMinor`.

- [ ] **Step 3: Validate migration and client generation**

Run:

```powershell
npx prisma format
npx prisma validate
npx prisma generate
```

Expected: all exit 0.

- [ ] **Step 4: Commit**

```powershell
git add prisma
git commit -m "feat(backend): persist guest checkout and Stripe orders"
```

### Task 4: Make all cart routes guest-safe

**Files:**
- Create: `src/lib/server/cart-owner.ts`
- Modify: `src/server/services/cart.service.ts`
- Modify: `src/app/api/cart/route.ts`
- Modify: `src/app/api/cart/items/route.ts`
- Modify: `src/app/api/cart/items/[itemId]/route.ts`
- Modify: `src/app/api/cart/clear/route.ts`
- Create: `test/frontend/guest-cart-contract.test.ts`

- [ ] **Step 1: Write source contract tests**

Assert that every cart route imports `resolveCartOwner`, no cart route returns an
unauthorized response merely because authentication is absent, and every item
mutation scopes the item lookup by resolved cart ID.

- [ ] **Step 2: Run RED**

Run:

```powershell
npx vitest run test/frontend/guest-cart-contract.test.ts
```

Expected: FAIL because the routes still require `getAuthenticatedUser`.

- [ ] **Step 3: Implement owner resolution**

Use `crypto.randomBytes(32).toString("base64url")` for the cookie token and
`createHash("sha256")` for the stored hash. Return:

```ts
export type CartOwner =
  | { kind: "user"; userId: string; ownerKey: string }
  | { kind: "guest"; guestTokenHash: string; ownerKey: string };
```

Issue `guest_cart` with HttpOnly, SameSite=Lax, Path=/, 30-day Max-Age, and
Secure in production.

- [ ] **Step 4: Refactor cart service and routes**

All service functions accept `CartOwner`. Database queries use either `userId`
or `guestTokenHash`. Route handlers attach a newly issued guest cookie to their
responses and preserve existing validation/error mappings.

- [ ] **Step 5: Run GREEN and commit**

Run:

```powershell
npx vitest run test/frontend/guest-cart-contract.test.ts
npm run typecheck
```

Expected: both exit 0.

Commit:

```powershell
git add src/lib/server/cart-owner.ts src/server/services/cart.service.ts src/app/api/cart test/frontend/guest-cart-contract.test.ts
git commit -m "feat(backend): support secure guest carts"
```

### Task 5: Create Stripe sessions and finalize webhook orders

**Files:**
- Create: `src/lib/server/stripe.ts`
- Create: `src/server/services/checkout.service.ts`
- Create: `src/server/services/email.service.ts`
- Create: `src/app/api/checkout/session/route.ts`
- Create: `src/app/api/checkout/session/[sessionId]/route.ts`
- Create: `src/app/api/stripe/webhook/route.ts`
- Modify: `src/server/services/admin.service.ts`
- Modify: `src/server/services/order.service.ts`
- Create: `test/frontend/stripe-checkout-contract.test.ts`

- [ ] **Step 1: Write failing security and configuration tests**

Read the implementation sources and assert:

```ts
expect(sessionSource).toContain('ui_mode: "embedded"');
expect(sessionSource).toContain('automatic_tax: { enabled: true }');
expect(sessionSource).toContain('allowed_countries: ["US"]');
expect(webhookSource).toContain("constructEvent");
expect(webhookSource).not.toContain("request.json()");
```

Also test the paid-event reducer with the same Stripe session ID twice and expect
one order identifier.

- [ ] **Step 2: Run RED**

Run:

```powershell
npx vitest run test/frontend/stripe-checkout-contract.test.ts
```

Expected: FAIL because checkout and webhook sources do not exist.

- [ ] **Step 3: Implement lazy clients and session creation**

The Stripe client reads `STRIPE_SECRET_KEY` only inside `getStripe()`.
`createEmbeddedCheckout` verifies the cart, snapshots server-side item data,
computes the shipping rule, stores a checkout record, and creates Checkout with:

```ts
{
  ui_mode: "embedded",
  mode: "payment",
  automatic_tax: { enabled: true },
  billing_address_collection: "required",
  shipping_address_collection: { allowed_countries: ["US"] },
  customer_creation: "always",
  return_url: `${siteUrl}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
}
```

- [ ] **Step 4: Implement signature verification and transaction**

Read `await request.text()`, pass it with the `stripe-signature` header and
`STRIPE_WEBHOOK_SECRET` to `stripe.webhooks.constructEvent`, and accept only
supported event types. `checkout.session.completed` creates one confirmed order
inside a transaction keyed by the unique Stripe session ID, decrements stock
once, and clears purchased cart rows.

- [ ] **Step 5: Add Brevo notifications**

Send via `POST https://api.brevo.com/v3/smtp/email` with `api-key` from
`BREVO_API_KEY`. Use escaped plain-text bodies and do not log recipient,
shipping address, response body, or credentials.

- [ ] **Step 6: Run GREEN and commit**

Run:

```powershell
npx vitest run test/frontend/stripe-checkout-contract.test.ts
npm run typecheck
```

Expected: both exit 0.

Commit:

```powershell
git add src/lib/server/stripe.ts src/server/services/checkout.service.ts src/server/services/email.service.ts src/app/api/checkout src/app/api/stripe src/server/services/admin.service.ts src/server/services/order.service.ts test/frontend/stripe-checkout-contract.test.ts
git commit -m "feat(backend): finalize paid Stripe checkout orders"
```

### Task 6: Embed checkout for guests

**Files:**
- Modify: `src/lib/client/api.ts`
- Modify: `src/lib/client/types.ts`
- Modify: `src/app/cart/page.tsx`
- Modify: `src/app/checkout/page.tsx`
- Create: `src/app/checkout/return/page.tsx`
- Modify: `src/components/cart/CartSummary.tsx`
- Modify: `src/contexts/CartContext.tsx`
- Create: `test/frontend/guest-checkout-ui.test.ts`

- [ ] **Step 1: Write failing UI contract tests**

Assert `/cart` and `/checkout` contain no sign-in gate, both contain
`Your cart is empty`, checkout imports `EmbeddedCheckoutProvider` and
`EmbeddedCheckout`, and `CartSummary` contains `$50`, `$7.95`, and
`Calculated by Stripe`.

- [ ] **Step 2: Run RED**

Run:

```powershell
npx vitest run test/frontend/guest-checkout-ui.test.ts
```

Expected: FAIL on the login gate and missing embedded checkout imports.

- [ ] **Step 3: Implement client DTOs and embedded frame**

Load Stripe from the publishable key returned by session creation, memoize the
promise, and render:

```tsx
<EmbeddedCheckoutProvider stripe={stripePromise} options={{ clientSecret }}>
  <EmbeddedCheckout />
</EmbeddedCheckoutProvider>
```

Fetch the cart regardless of authentication. Preserve empty, loading, and error
states and keep the summary in the four-column right rail.

- [ ] **Step 4: Implement the return page**

Read `session_id`, call the owner-bound safe status route, refresh the cart on a
paid result, and render a success state with the order identifier.

- [ ] **Step 5: Run GREEN and commit**

Run:

```powershell
npx vitest run test/frontend/guest-checkout-ui.test.ts
npm run lint
npm run typecheck
```

Expected: all exit 0.

Commit:

```powershell
git add src/lib/client src/app/cart/page.tsx src/app/checkout src/components/cart/CartSummary.tsx src/contexts/CartContext.tsx test/frontend/guest-checkout-ui.test.ts
git commit -m "feat(frontend): embed Stripe guest checkout"
```

### Task 7: Full QA gate

**Files:**
- Create: `test/e2e/guest-checkout.spec.ts`
- Modify: `.env.example`
- Create: `reports/stripe-checkout-qa-2026-07-30.md`

- [ ] **Step 1: Add browser flow**

Start with a fresh browser context, open `/products`, open the first in-stock
product, add it to the cart, verify `/cart`, continue to `/checkout`, and assert
the embedded Checkout iframe and right-side summary. In an isolated context,
open `/checkout` and assert `Your cart is empty`.

- [ ] **Step 2: Document environment variable names**

Add names only:

```dotenv
SITE_URL=https://jasnguyquaventa.com
STRIPE_SECRET_KEY=
STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
BREVO_API_KEY=
ORDER_NOTIFICATION_EMAIL=support@jasnguyquaventa.com
```

- [ ] **Step 3: Run the complete gate**

Run:

```powershell
npm ci
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
node automation/artifact-scan-cli.mjs --root .next
git grep -n -E "(sk_live_|pk_live_|xkeysib-|cfut_)"
```

Expected: every command exits 0; the credential grep has no matches.

- [ ] **Step 4: Record redacted evidence and commit**

The report records commands, exit codes, UTC timestamp, result counts, browser
coverage, and limitations. It contains no keys, email destination PII beyond the
public support address, card data, or checkout client secret.

Commit:

```powershell
git add .env.example test/e2e/guest-checkout.spec.ts reports/stripe-checkout-qa-2026-07-30.md
git commit -m "test(qa): verify guest Stripe checkout"
```

### Task 8: Inject secrets, register webhook, deploy, and verify

**Files:**
- Modify: `docs/agent-memory/current-state.yaml`
- Create: `reports/deployment-stripe-checkout-2026-07-30.md`

- [ ] **Step 1: Prepare production safely**

Read credentials only from user-authorized session input into process memory.
Never print them. SSH to the known EC2 host using the supplied PEM, create a
timestamped backup of `shared/site.env`, and update the six required variables
with restrictive permissions.

- [ ] **Step 2: Register the live webhook**

Use the Stripe API to create or reuse
`https://jasnguyquaventa.com/api/stripe/webhook` subscribed to
`checkout.session.completed`, `checkout.session.async_payment_succeeded`, and
`checkout.session.expired`. Capture the returned signing secret once and inject
it into `shared/site.env` without displaying it.

- [ ] **Step 3: Dry-run and apply the release**

Run:

```powershell
.\deployment\Invoke-DeploymentDryRun.ps1 -RemoteHost ubuntu@184.169.186.120 -IdentityFile 'C:\Users\app\Desktop\新建文件夹\jasnguyquaventa-web-key.pem'
```

Expected: dry-run reports no mutation. Then run the approved deployment with the
same site-scoped settings and `-Apply`, identifying the previous stable release
for rollback.

- [ ] **Step 4: Verify production**

Verify origin and public health, product access, fresh guest add-to-cart, cart
cookie flags, checkout-session creation, Embedded Checkout iframe mounting,
USD/US/shipping/tax configuration through safe Stripe session retrieval, webhook
endpoint registration, empty cart text, and no browser console errors.

Do not submit a live card charge. A final real payment remains an explicit
account-owner action because the supplied credentials are live-mode credentials.

- [ ] **Step 5: Record verified facts and commit**

Write a redacted deployment report with release ID, commit, route health, Stripe
mode, webhook registration status, E2E results, rollback target, and the
real-charge boundary. Advance `current-state.yaml` only for facts supported by
fresh evidence.

Commit:

```powershell
git add reports/deployment-stripe-checkout-2026-07-30.md docs/agent-memory/current-state.yaml
git commit -m "docs(devops): record Stripe checkout deployment"
```
