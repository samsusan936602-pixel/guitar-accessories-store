# SITE-12 Alibaba Cloud production deployment

## Outcome

- Production host: Alibaba Cloud ECS `47.90.241.167` (Alibaba Cloud Linux 3)
- Active release: `20260828T092100Z`
- Public URLs: `https://jasnguyquaventa.com` and `https://www.jasnguyquaventa.com`
- Cloudflare proxied A records point to the Alibaba Cloud origin.
- TLS certificate covers both hostnames and expires on 2026-11-26; Certbot renewal is configured through Cloudflare DNS validation.
- Catalog was initialized from the approved source data: 5 categories, 101 real products, and 101 variants.
- No historical paid orders existed in the prior production evidence. Guest carts and open unpaid checkout sessions were intentionally not migrated.
- No real payment was submitted during deployment verification.

## Production verification

| Check | Result |
|---|---|
| Alibaba origin service | `jasnguyquaventa-web` active |
| Nginx | active |
| Origin health | HTTP 200 at `127.0.0.1:3199/api/health` |
| Cloudflare public health | HTTP 200 for root and `www` |
| Browser E2E | 5/5 production checks passed |
| Guest checkout | Real product add-to-cart, cart isolation, and Stripe Embedded Checkout passed |
| Stripe Session | Live, USD, Embedded Checkout, Adaptive Pricing disabled, automatic tax enabled, US-only shipping |
| Stripe Webhook | One enabled endpoint at `/api/stripe/webhook`; two previous duplicate endpoints disabled |
| Brevo | `support@jasnguyquaventa.com` sender active |
| Database | 5 categories; 101 products; 101 variants; 0 orders |
| Secret boundary | No `.env` files inside the release; runtime secrets are server-only in mode `0600` |
| Operations | Validated PostgreSQL backup completed; daily backup and five-minute origin-health timers enabled |

## Deployment notes

- A prior AWS origin could not be reached during this migration. The new host was initialized from the repository's reviewed catalog and production configuration supplied by the site owner.
- PostgreSQL on Alibaba Cloud Linux initially used `ident` authentication for local TCP connections. It was changed to `scram-sha-256` for `127.0.0.1` and `::1`, and the application role password was regenerated in SCRAM format. Direct TCP login as the application role then passed.
- The initial partial archive upload and two pre-switch database-migration attempts failed safely. No release was switched until the final deployment unit exited with `Result=success` and `ExecMainStatus=0`.
- The full dependency install reports development-tool advisories. The previous standalone-production audit recorded zero production vulnerabilities; no dependency upgrade was performed during this infrastructure migration.

## Evidence

| Timestamp (UTC) | Command or check | Exit | Summary |
|---|---|---:|---|
| 2026-08-28 09:21 | Alibaba systemd deployment | 0 | Next.js build generated 35 static pages; both Prisma migrations applied; release atomically switched and internal health check passed |
| 2026-08-28 09:26 | Product import transaction | 0 | Imported 5 categories, 101 products, and 101 variants from the approved catalog JSON |
| 2026-08-28 09:37 | Cloudflare DNS-01 certificate issuance | 0 | Certificate issued for root and `www`, then deployed to the JASNGUY Nginx virtual host |
| 2026-08-28 09:39 | Cloudflare A-record update | 0 | Root and `www` records updated to `47.90.241.167` with proxying retained |
| 2026-08-28 09:40 | Public HTTPS health | 0 | Root and `www` public health endpoints returned HTTP 200 and appeared in the Alibaba Nginx access log |
| 2026-08-28 09:41 | `E2E_BASE_URL=https://jasnguyquaventa.com npm run test:e2e` | 0 | 5/5 production browser checks passed |
| 2026-08-28 09:42 | Stripe, Brevo, database, and artifact checks | 0 | Live USD checkout, enabled webhook, active support sender, catalog counts, no release env files |
| 2026-08-28 09:43 | Backup and health timer validation | 0 | Custom PostgreSQL backup verified and both timers enabled |

