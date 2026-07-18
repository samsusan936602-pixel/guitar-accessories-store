# Real Product Catalog Acquisition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 101 untraceable synthetic catalog records with 101 real, source-backed guitar-accessory products whose identities, descriptions, and images can be audited, with clearly labeled local procurement prices, sale options, and planned stock.

**Architecture:** Keep API contract v1 and the existing Prisma schema frozen. Product acquisition writes a rights/source manifest beside the import JSON, stores downloaded originals outside Git, and publishes optimized local images during the approved import script. Factual product identity and imagery come from authorized catalog sources; prices, default sale options, and inventory are local procurement settings whose estimated basis is recorded separately and never presented as source facts.

**Tech Stack:** TypeScript, Openverse API, public manufacturer/retailer HTML and JSON-LD, Playwright/HTTP fetch, Sharp, Prisma 7, PostgreSQL, Vitest, Playwright E2E.

---

## File Map

- `data/raw/product-catalog/source-audit.json`: robots, terms, request limits, and source eligibility.
- `data/raw/product-catalog/candidates.json`: candidate records before acceptance.
- `data/products/source-manifest.json`: accepted source, price, variant, and rights evidence for every product.
- `data/products/products.json`: normalized v1 import payload.
- `data/products/<slug>/images/original.*`: accepted source image; ignored by Git.
- `data/products/<slug>/images/main.webp`: optimized main image; ignored by Git.
- `scripts/import-products.ts`: validate provenance, support dry-run, copy images into `public/products/SITE-12/`, and import portable image URLs.
- `public/products/SITE-12/<slug>/main.webp`: generated runtime artifact; ignored by Git.
- `reports/product-import-report.md`: QA-owned final import evidence.
- `test/qa-helpers/verify-product-catalog.mjs`: QA validation of counts, provenance, image integrity, and runtime output.

## Acceptance Rules

1. Exactly 101 active products: guitar strings 21; picks 20; capos 20; metronomes 20; cases/storage 20.
2. Every product has a real authorized-catalog source URL, retrieval timestamp, source title, brand, model/product code when available, and an exact matching product image.
3. Descriptions are factual paraphrases, not copied marketing text.
4. Images are at least 800px on one axis, decode successfully, have unique SHA-256 unless the source explicitly shares one product-family image, and have no third-party watermark.
5. Every image records creator/owner, original URL, landing URL, reuse basis, license/terms URL, and attribution text when required.
6. A publicly visible page is not sufficient evidence of reuse rights. If image rights are not explicit, reject the candidate.
7. Do not use search-result thumbnails, third-party image proxies, anti-bot bypasses, or Unsplash web scraping.
8. Price is a local procurement estimate in USD, selected from the product's brand, materials, specifications, and market tier. Record `pricingBasis: "local-procurement-estimate"` and do not claim that Icecat supplied the price.
9. Stock is a local purchasing plan, normally 10–100 units according to estimated unit cost and expected turnover. Record `inventoryBasis: "local-purchase-plan"` and do not claim source inventory.
10. When the source has no selectable variants, create one `Standard` store sale option and record `variantBasis: "local-standard-option"`; do not describe it as a manufacturer variant.
11. API v1 and `prisma/schema.prisma` do not change.
12. Open Icecat Content License v1.4 must be checked before import. Its restriction on downstream commercial use inside a generative AI framework blocks this AI-assisted workflow unless Icecat provides separate written or commercial authorization; authenticated access alone is not sufficient.

---

### Task 1: Audit eligible catalog sources

**Owner:** Product

**Files:**

- Create: `data/raw/product-catalog/source-audit.json`
- Create: `data/raw/product-catalog/candidates.json`

- [ ] **Step 1: Build the source audit**

For every proposed domain, store this exact shape:

```json
{
  "domain": "example.com",
  "robotsUrl": "https://example.com/robots.txt",
  "robotsCheckedAt": "ISO-8601",
  "catalogPathsAllowed": true,
  "termsUrl": "https://example.com/terms",
  "factualDataUse": "allowed|unclear|forbidden",
  "imageReuse": "open-license|brand-syndication|forbidden|unclear",
  "requestDelayMs": 1500,
  "notes": "Evidence-based summary"
}
```

Reject domains whose catalog paths are disallowed, whose automated access terms prohibit the workflow, or whose image reuse basis is unclear.

- [ ] **Step 2: Build a candidate pool**

Collect at least 130 candidates so the rights and quality gates can reject weak records. Each candidate must contain:

```json
{
  "categorySlug": "capos",
  "sourceUrl": "https://...",
  "sourceDomain": "example.com",
  "sourceTitle": "Exact visible product title",
  "brand": "Exact visible brand",
  "model": "Exact model or product code",
  "estimatedPriceMinor": 2499,
  "currency": "USD",
  "pricingBasis": "local-procurement-estimate",
  "saleOptions": [{ "name": "Standard", "priceMinor": 2499, "variantBasis": "local-standard-option" }],
  "imageCandidate": {
    "originalUrl": "https://...",
    "landingUrl": "https://...",
    "reuseBasis": "CC BY 4.0",
    "licenseUrl": "https://..."
  },
  "retrievedAt": "ISO-8601"
}
```

- [ ] **Step 3: Run the feasibility gate**

Run:

```powershell
node -e "const c=require('./data/raw/product-catalog/candidates.json'); const g=Object.groupBy(c, x=>x.categorySlug); console.log(Object.fromEntries(Object.entries(g).map(([k,v])=>[k,v.length])))"
```

Expected: at least 26 candidates per category and at least 130 total.

If fewer than 101 candidates pass the real-product identity, exact-image, and explicit image-rights gates, stop with `BLOCKED` and report the exact shortfall. Missing source price or source variants no longer rejects a product; those fields use the labeled local procurement settings above. Do not fill identity or image gaps with synthetic products.

---

### Task 2: Create the provenance-aware acquisition pipeline

**Owner:** Product

**Files:**

- Create: `scripts/import-open-product-catalog.ts`
- Modify: `scripts/import-products.ts`

- [ ] **Step 1: Define accepted source records**

Add these interfaces to `scripts/import-open-product-catalog.ts`:

```ts
interface AcceptedSource {
  slug: string;
  categorySlug: "guitar-strings" | "picks" | "capos" | "metronomes" | "cases-storage";
  sourceUrl: string;
  sourceDomain: string;
  sourceTitle: string;
  brand: string;
  model: string | null;
  factualFields: {
    name: string;
    description: string;
    priceMinor: number;
    currency: "USD";
    variants: Array<{ name: string; priceMinor: number }>;
  };
  image: {
    originalUrl: string;
    landingUrl: string;
    creator: string | null;
    creatorUrl: string | null;
    reuseBasis: string;
    licenseUrl: string;
    attribution: string;
    width: number;
    height: number;
    sha256: string;
  };
  retrievedAt: string;
  pricingBasis: "local-procurement-estimate";
  variantBasis: "source-backed" | "local-standard-option";
  inventoryBasis: "local-purchase-plan";
}
```

- [ ] **Step 2: Validate the rights and data gates**

The pipeline must reject a record when:

```ts
if (!record.sourceUrl.startsWith("https://")) reject("missing HTTPS source");
if (!record.image.licenseUrl.startsWith("https://")) reject("missing image license");
if (record.image.width < 800 && record.image.height < 800) reject("image below 800px");
if (/\bNC\b|noncommercial/i.test(record.image.reuseBasis)) reject("non-commercial license");
if (record.factualFields.variants.length === 0) reject("missing store sale option");
if (record.factualFields.priceMinor < 1) reject("missing local procurement price");
if (record.pricingBasis !== "local-procurement-estimate") reject("unlabeled price basis");
if (!["source-backed", "local-standard-option"].includes(record.variantBasis)) reject("unlabeled sale-option basis");
if (record.inventoryBasis !== "local-purchase-plan") reject("unlabeled inventory basis");
```

- [ ] **Step 3: Add portable local-image publishing**

Store `/products/SITE-12/<slug>/main.webp` in `products.json`. During import, require:

```ts
const publicBaseUrl = new URL(process.env.PUBLIC_SITE_URL!);
const runtimeImageUrl = new URL(product.imageUrl, publicBaseUrl).toString();
```

Copy the verified WebP from `data/products/<slug>/images/main.webp` to `public/products/SITE-12/<slug>/main.webp` before the Prisma upsert. The database receives `runtimeImageUrl`; source JSON remains deployment-portable.

- [ ] **Step 4: Add dry-run mode**

`npx tsx scripts/import-products.ts --dry-run` must validate all files, counts, category quotas, variants, prices, rights records, and image hashes without writing the database or `public/`.

- [ ] **Step 5: Run the pipeline tests**

Run:

```powershell
npx tsx scripts/import-products.ts --dry-run
```

Expected: exit 0, exactly 101 products, 5 categories, at least 101 variants, zero placeholder URLs, zero missing rights records, and zero database writes.

---

### Task 3: Acquire and normalize all 101 products

**Owner:** Product

**Files:**

- Create: `data/products/source-manifest.json`
- Modify: `data/products/products.json`
- Create: `data/products/<slug>/images/original.*`
- Create: `data/products/<slug>/images/main.webp`

- [ ] **Step 1: Process guitar strings**

Accept 21 distinct real products. Preserve exact gauge/material variants when the source provides them; otherwise use one local `Standard` sale option. Reject records whose photo shows a different brand/model from the source title.

- [ ] **Step 2: Process picks**

Accept 20 distinct real products. Source-backed variant names must correspond to documented gauge, material, size, or pack count; otherwise use one local `Standard` sale option.

- [ ] **Step 3: Process capos**

Accept 20 distinct real products. Distinguish trigger, yoke, partial, classical, and strap styles only when the source supports the claim.

- [ ] **Step 4: Process metronomes**

Accept 20 distinct real products. Do not label tuners, watches, or generic phone apps as standalone metronomes unless the exact product page describes that function.

- [ ] **Step 5: Process cases and storage**

Accept 20 distinct real products. The image must show the same case, bag, stand, hanger, pedalboard case, or organizer named by the source; a pedalboard alone does not qualify as a pedalboard case.

- [ ] **Step 6: Normalize images**

For every accepted source image, create:

```text
data/products/<slug>/images/original.<source-extension>
data/products/<slug>/images/main.webp
```

Use Sharp to auto-orient and create a WebP constrained to 1600×1600 without upscaling. Do not remove watermarks or logos.

- [ ] **Step 7: Generate final import JSON**

`products.json` must retain the existing v1 shape:

```json
{
  "slug": "source-backed-slug",
  "name": "Source-backed product name",
  "brand": "Source-backed brand",
  "categorySlug": "capos",
  "description": "Factual paraphrase supported by the source.",
  "imageUrl": "/products/SITE-12/source-backed-slug/main.webp",
  "images": ["/products/SITE-12/source-backed-slug/main.webp"],
  "status": "ACTIVE",
  "variants": [
    {
      "sku": "CAP-SOURCE-CODE-VARIANT",
      "name": "Source-backed variant",
      "priceMinor": 2499,
      "stock": 25
    }
  ]
}
```

- [ ] **Step 8: Run the Product self-check**

Run:

```powershell
npx tsx scripts/import-products.ts --dry-run
```

Expected: exit 0 with all acceptance counts and no rights, image, duplicate, or placeholder failures.

- [ ] **Step 9: Commit Product-owned metadata and scripts**

Do not commit downloaded image binaries. Commit only the normalized JSON, rights/source manifest, source audit, candidate metadata, and import scripts:

```powershell
git add data/raw/product-catalog/source-audit.json data/raw/product-catalog/candidates.json data/products/products.json data/products/source-manifest.json scripts/import-open-product-catalog.ts scripts/import-products.ts
git commit -m "feat(product): replace synthetic catalog with sourced products"
```

---

### Task 4: Import and verify the local catalog

**Owner:** Product, then QA

**Files:**

- Generated: `public/products/SITE-12/**`
- Create: `test/qa-helpers/verify-product-catalog.mjs`
- Modify: `reports/product-import-report.md`

- [ ] **Step 1: Import through the approved script**

Run:

```powershell
npx tsx scripts/import-products.ts
```

Expected: exit 0, 5 categories, exactly 101 active products, all accepted variants upserted, and 101 published main images.

- [ ] **Step 2: Verify the API**

The QA helper must request all pages from `/api/products`, assert 101 unique slugs, assert the exact category quotas, assert every `imageUrl` resolves with HTTP 200 and an image content type, and assert no URL contains `placehold.co`.

Run:

```powershell
node test/qa-helpers/verify-product-catalog.mjs
```

Expected: exit 0 with 101/101 product records and 101/101 images passing.

- [ ] **Step 3: Verify the storefront**

Run:

```powershell
npm run typecheck
npm run build
npx playwright test test/e2e/common-chord.spec.ts --workers=1 --reporter=line
```

Expected: all exit 0.

- [ ] **Step 4: Capture evidence**

QA captures homepage, each category-filtered product list, and five representative detail pages. Reject mismatched brands, repeated fallback images, broken images, placeholder URLs, and descriptions that claim unsupported specifications.

- [ ] **Step 5: Record the import report**

`reports/product-import-report.md` must record:

- source domains and robots/terms checks;
- accepted/rejected candidate counts;
- 101 product and category totals;
- image license distribution;
- image dimensions and hash uniqueness;
- import command and exit code;
- API and storefront verification;
- any store-seeded inventory values;
- timestamp and contract hash.

- [ ] **Step 6: Commit QA evidence**

```powershell
git add test/qa-helpers/verify-product-catalog.mjs reports/product-import-report.md docs/test-results/product-catalog
git commit -m "test(qa): verify sourced product catalog"
```

---

### Task 5: Return the site to user review

**Owner:** Site Controller

**Files:**

- Modify: `site-status.yaml`
- Modify: `docs/agent-memory/current-state.yaml`

- [ ] **Step 1: Verify contract integrity**

Run:

```powershell
(Get-FileHash -Algorithm SHA256 -LiteralPath openapi.yaml).Hash
```

Expected:

```text
CE9A9A3DAD73C4AE89A78BC91A5709952038E2530481467BDC654C140B6E4263
```

- [ ] **Step 2: Update verified state**

Only after Product self-check, import, API verification, browser QA, and rights evidence pass:

- set `T-PROD-IMAGES-001` to `DONE`;
- set site state to `USER_REVIEW`;
- record the source manifest, import report, and screenshot evidence;
- add a persistent fact stating that 101 products are source-backed and image-rights audited.

- [ ] **Step 3: Commit controller state**

```powershell
git add site-status.yaml docs/agent-memory/current-state.yaml
git commit -m "chore(controller): return sourced catalog to user review"
```

---

## Plan Self-Review

- Spec coverage: includes real names, brands, descriptions, local procurement prices, labeled store sale options, rights-audited images, exact category quotas, import, runtime serving, QA, and controller state.
- Contract coverage: API v1 and Prisma schema stay frozen.
- Rights coverage: public visibility alone is rejected; every image needs explicit reuse evidence.
- Data honesty: local estimated prices, sale options, and planned stock are explicitly separated from source facts.
- Failure behavior: fewer than 101 rights-cleared candidates blocks the import rather than reintroducing synthetic records.
- Placeholder scan: no deferred implementation placeholders remain.
