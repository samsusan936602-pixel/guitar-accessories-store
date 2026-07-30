# SITE-12 production deployment and Stripe checkout evidence

## Outcome

- Final production release: `20260730T165320Z`
- Deployed source commit: `01bfa97ee859e728c64fad1ad9d75178037009b0`
- Public URL: `https://jasnguyquaventa.com`
- Runtime: Next.js standalone server behind Nginx and Cloudflare
- Production catalog: 101 reviewed real products, all 101 active, with 101 unique variants
- Guest checkout: product discovery, add-to-cart, cart isolation, `/checkout`, and Stripe Embedded Checkout verified
- Payment policy: live Stripe mode, USD only, automatic tax enabled, United States shipping only
- Stripe Adaptive Pricing: explicitly disabled so Checkout does not offer currency conversion
- Shipping verified on the sampled checkout: USD 7.95 below the free-shipping threshold
- Paid-order rows after QA: 0
- No real payment or charge was submitted during verification

## Production state

| Check | Verified result |
|---|---|
| Deployment unit | `Result=success`, `ExecMainStatus=0` |
| Current release | `/var/www/jasnguyquaventa-web/releases/20260730T165320Z` |
| Application service | `active` |
| Internal health | HTTP 200, application reports `ready` |
| Public health | HTTP 200 |
| Release size | 117 MB |
| Root filesystem | 1.4 GB free after release compaction |
| Failed systemd units | 0 after clearing historical transient deployment failures |
| Release environment files | 0 |
| Shared environment permissions | `0600` |
| Runtime static assets | present |
| Runtime product catalog | `data/products/products.json` present at the expected path |
| Prisma migrations | 2 found, no pending migrations |
| Database counts | products 101; active products 101; variants 101; checkout records 3; paid orders 0 |

The prior working release `20260730T160937Z` remains available for rollback.

## Stripe verification

The latest production-created Checkout Session reported:

| Field | Value |
|---|---|
| Live mode | true |
| Mode | `payment` |
| UI mode | `embedded_page` |
| Session status | `open` |
| Payment status | `unpaid` |
| Currency | `usd` |
| Adaptive Pricing | disabled |
| Automatic tax | enabled |
| Allowed shipping countries | `US` only |
| Sample subtotal | USD 24.99 |
| Sample shipping | USD 7.95 |
| Sample total before Stripe-collected tax/address completion | USD 32.94 |
| Return URL | production `/checkout/return` URL with Checkout Session placeholder |

Exactly one enabled production webhook endpoint targets `/api/stripe/webhook`. It subscribes to:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.expired`

An unsigned webhook request returned HTTP 400. This confirms the public endpoint does not accept an unverified payload.

## Email and Cloudflare verification

- Brevo reports `jasnguyquaventa.com` verified and authenticated.
- The `support@jasnguyquaventa.com` Brevo sender is active.
- Cloudflare Email Routing remains enabled with one active support-address forwarding rule to the previously verified Gmail destination.
- Public MX records resolve to Cloudflare Email Routing.
- Representative crawler requests from `GPTBot`, `ClaudeBot`, `Google-Extended`, and `PerplexityBot` each received HTTP 200 from `/products`.
- The previously verified Cloudflare crawler policy remains recorded in `reports/cloudflare-crawler-policy-2026-07-24.md`.

## Fresh evidence

Secrets and destination personal information are omitted from all commands and output summaries.

| Timestamp (UTC) | Working directory | Command or check | Exit | Result summary |
|---|---|---|---:|---|
| 2026-07-30 16:28:43–16:31:58 | EC2 site root | systemd transient production deployment | 0 | Next.js compiled; 35 static pages generated; Prisma reported no pending migrations; release switched and deployment verified |
| 2026-07-30 16:32 | `D:\codex-project\web12` | `E2E_BASE_URL=https://jasnguyquaventa.com npm run test:e2e` | 0 | 5/5 Playwright checks passed, including guest add-to-cart and semantic Stripe payment-frame mounting |
| 2026-07-30 16:33 | `D:\codex-project\web12` | `npm run lint` | 0 | 0 errors; 12 pre-existing warnings |
| 2026-07-30 16:33 | `D:\codex-project\web12` | `npm run typecheck` | 0 | TypeScript passed |
| 2026-07-30 16:33 | `D:\codex-project\web12` | `npm run test` | 0 | 7 files and 45 tests passed |
| 2026-07-30 16:33 | `D:\codex-project\web12` | `npm audit --omit=dev --audit-level=high` | 0 | 0 production vulnerabilities |
| 2026-07-30 16:33 | `D:\codex-project\web12\automation` | targeted deployment-validator test | 0 | Product-catalog layout and standalone secret-boundary assertion passed |
| 2026-07-30 16:34 | EC2 production runtime | release, artifact, permissions, and PostgreSQL count checks | 0 | Correct release; no bundled env files; catalog present; 101/101/101 catalog counts; 0 orders |
| 2026-07-30 16:35 | EC2 production runtime | Stripe Checkout Session and webhook endpoint API reads | 0 | Live embedded USD checkout; automatic tax; US-only; one enabled webhook with the expected events |
| 2026-07-30 16:36 | EC2 production runtime | Brevo domain and sender API reads | 0 | Domain verified/authenticated; support sender active |
| 2026-07-30 16:36 | `D:\codex-project\web12` | crawler-user-agent HTTPS requests and public MX lookup | 0 | Four representative AI crawler UAs returned 200; Cloudflare MX records present |
| 2026-07-30 16:53–16:57 | EC2 site root | systemd production deployment of the USD-only checkout patch | 0 | Release `20260730T165320Z` built, migrated with no pending migrations, switched, and passed internal and public health checks |
| 2026-07-30 17:00 | production browser | new anonymous visitor: real product → cart → `/checkout` | 0 | Stripe Embedded Checkout showed US$32.94, US-only address selection, email, tax, and payment fields; no currency-conversion selector was present |
| 2026-07-30 17:00 | production browser | separate anonymous visitor opens `/cart` | 0 | Cart displayed `Your cart is empty`, confirming guest-cart isolation |
| 2026-07-30 17:01 | `D:\codex-project\web12` | `E2E_BASE_URL=https://jasnguyquaventa.com npm run test:e2e` | 0 | 5/5 production browser checks passed after the USD-only patch |

## Residual concerns

- The full development-tool dependency audit reports 9 high advisories in the ESLint toolchain and requires breaking major-version upgrades. Those development-only packages are not shipped in the 117 MB standalone production runtime; the production dependency audit reports 0 vulnerabilities.
- The previously accepted project concerns remain: no API rate limiter and no server-side JWT revocation list.
