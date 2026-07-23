# Production deployment evidence — 2026-07-23

## Outcome

- Site: `SITE-12`
- Release: `20260723T122118Z`
- Public URL: `https://jasnguyquaventa.com`
- Origin: EC2 `184.169.186.120`
- Result: deployed and operational

No credentials or real customer data are recorded in this report.

## Deployment evidence

| Time (UTC) | Evidence | Exit/result |
| --- | --- | --- |
| 12:24 | `systemctl status jasnguyquaventa-web` | active; Next.js 15.5.21 ready on `127.0.0.1:3199` |
| 12:25 | Origin and Nginx `/api/health` requests | HTTP 200, `status=ready` |
| 12:32 | `certbot --nginx` for apex and `www` | certificate issued; expires 2026-10-21; renewal scheduled |
| 12:33 | Cloudflare A-record and SSL configuration | apex and `www` proxied; SSL mode `strict` |
| 12:34 | Cloudflare edge `/api/health` | HTTP 200; `CF-RAY` present |
| 12:37 | PostgreSQL backup service | valid custom-format dump created (40,325 bytes) |
| 12:37 | systemd timers | database backup and five-minute health-check timers active |
| 12:39 | Cloudflare Email Routing | destination verified; `support@` forwarding rule enabled |
| 12:39 | Brevo domain validation | verified and authenticated; two DKIM, Brevo code, and DMARC records valid |
| 12:41 | Brevo transactional loop test | message accepted, delivered through the support route, and opened |
| 12:40 | Production-origin Playwright smoke suite | 3/3 passed |
| 12:43 | `npm run lint` | exit 0; 13 existing warnings, 0 errors |
| 12:43 | `npm run typecheck` | exit 0 |
| 12:43 | `npm run test` | 26/26 passed |
| 12:43 | `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |
| 12:46 | `npm run build` | exit 0; 32 application routes generated |

## Database

The production database was dropped and recreated before schema deployment, as
requested. The initial migration was then applied and the reviewed catalog was
imported. A fresh production query returned 101 products.

## DNS and email

- Cloudflare is authoritative and proxies the apex and `www` hostnames.
- Cloudflare Email Routing MX/SPF records are published.
- `support@jasnguyquaventa.com` forwards to the verified Gmail destination.
- Brevo domain authentication is complete with DKIM and DMARC.
- Gmail's local “Send mail as” SMTP authentication remains the user's stated
  hand-off; the required Brevo-side domain work is complete.

## Operations and security

- The application runs as the unprivileged `jasnguyquaventa` user.
- The production environment file is owned by that user and has mode `0600`.
- Nginx terminates TLS and proxies only to the loopback application port.
- PostgreSQL backups run daily with seven-day retention.
- Origin health is checked every five minutes.
- Credentials were not committed to Git or copied into the release artifact.

## Verification note

The local Playwright Chromium process could not establish a Cloudflare-edge
connection in this workstation's network environment (`ERR_CONNECTION_CLOSED`);
the failed attempts produced no origin access-log entry. The same three browser
tests passed against the public TLS origin, while independent Cloudflare-edge
HTTPS requests returned HTTP 200 and Cloudflare response headers. This isolates
the browser failure to the local browser/network path, not the deployed site.

## Accepted residual concerns

The previously accepted lack of an application-level API rate limiter and a
server-side JWT blacklist remains unchanged. These were not deployment blockers.
