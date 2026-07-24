# Cloudflare crawler policy evidence — 2026-07-24

## Requested outcome

Disable Cloudflare crawler blocking and permit AI crawlers to access the public
site.

## Applied configuration

Cloudflare Bot Management was updated and read back with the following values:

- Bot Fight Mode: disabled
- AI bots protection: disabled
- Content bots protection: disabled
- AI crawler labyrinth protection: disabled
- Cloudflare managed `robots.txt`: disabled
- Cloudflare robots variant: off
- Active AI Crawl Control WAF blocking rules: zero

## Live verification

At `2026-07-24T10:49:00Z`, requests to the public homepage returned HTTP 200 for
each of these user agents:

- GPTBot
- ClaudeBot
- CCBot
- Google-Extended
- Applebot-Extended
- CloudflareBrowserRenderingCrawler

The public `/robots.txt` response is HTTP 404, so Cloudflare is no longer
publishing AI-specific `Disallow` directives. The site therefore has no
robots-level restriction on those crawlers.

No credentials are recorded in this report.
