# Real Product Catalog Acquisition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 101 untraceable synthetic catalog records with 101 honest Common Chord generic procurement SKUs using real, category-exact, commercially reusable photographs, with auditable image rights and clearly labeled local procurement prices, sale options, and planned stock.

**Architecture:** Keep API contract v1 and the existing Prisma schema frozen. Product acquisition writes a rights/source manifest beside the import JSON, stores downloaded originals outside Git, and publishes optimized local images during the approved import script. Image provenance comes from item-level open-license sources. Product identity is a store-defined generic procurement target and is never represented as the photographer's, source site's, or pictured manufacturer's product. Prices, default sale options, and inventory are local procurement settings whose estimated basis is recorded separately.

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
- `src/components/product/ProductCard.tsx`: square, contained collection media.
- `src/components/product/ProductDetail.tsx`: square, contained primary and thumbnail media.
- `src/components/product/ProductImage.tsx`: honest product-image error state without category-image substitution.
- `reports/product-import-report.md`: QA-owned final import evidence.
- `test/qa-helpers/verify-product-catalog.mjs`: QA validation of counts, provenance, image integrity, and runtime output.

## Acceptance Rules

1. Exactly 101 active products: guitar strings 21; picks 20; capos 20; metronomes 20; cases/storage 20.
2. Every product has an item-level image source URL, retrieval timestamp, source title, and category-exact real photograph. Its catalog identity is explicitly marked `store-defined-generic-sku`; it does not claim the source title, creator, or photographed manufacturer as its brand/model.
3. Descriptions are factual paraphrases, not copied marketing text.
4. Source images are at least 1600px on the longest side, decode successfully, have unique SHA-256, and have no third-party watermark.
5. Every image records creator/owner, original URL, landing URL, reuse basis, license/terms URL, attribution text, performed modifications, dimensions, and SHA-256.
6. A publicly visible page is not sufficient evidence of reuse rights. If image rights are not explicit, reject the candidate.
7. Do not use search-result thumbnails, third-party image proxies, anti-bot bypasses, or Unsplash web scraping.
8. Price is a local procurement estimate in USD, selected from category, visible construction, intended use, and expected procurement tier. Record `pricingBasis: "local-procurement-estimate"` and do not claim that the image source supplied the price.
9. Stock is a local purchasing plan, normally 10–100 units according to estimated unit cost and expected turnover. Record `inventoryBasis: "local-purchase-plan"` and do not claim source inventory.
10. When the source has no selectable variants, create one `Standard` store sale option and record `variantBasis: "local-standard-option"`; do not describe it as a manufacturer variant.
11. API v1 and `prisma/schema.prisma` do not change.
12. Open Icecat is excluded because its Content License v1.4 restriction blocks this AI-assisted commercial workflow without separate authorization.
13. Images with prominent or unresolved third-party product branding are rejected. Watermarks and logos are never removed.
14. Accepted image licenses are CC0, Public Domain, CC BY, and CC BY-SA. NC and ND licenses are rejected. Image resizing, ordinary framing crops, auto-orientation, and WebP conversion are disclosed; ShareAlike obligations are preserved.
15. Primary product images use a 1600×1600 pure-white canvas, show the complete product centered at normally 72–88% canvas fill, and contain no unrelated props, decorative scene, text overlay, or promotional badge.
16. Every SKU has a unique primary image. Lifestyle images may appear only as secondary media.
17. Product cards and primary detail media use a square container with `object-contain`; runtime image errors must not silently display a repeated category hero as though it were the product.
18. Every accepted image is a real camera photograph of a physical product and records `photoAuthenticity: "camera-photograph"` plus evidence from the item-level source page. AI-generated imagery, generative fill, AI background replacement, 3D renders, illustrations, and placeholders are rejected.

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
  "sourceTitle": "Image source page title",
  "catalogName": "Store-authored generic product name",
  "brand": "Common Chord",
  "model": null,
  "catalogIdentityBasis": "store-defined-generic-sku",
  "imageDepictionBasis": "category-exact-reference",
  "procurementBasis": "generic-equivalent-to-be-sourced",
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

If fewer than 101 candidates pass the category-exact image, explicit image-rights, resolution, branding, and quality gates, continue auditing approved open-license sources before reporting a genuine exhausted-source blocker. Missing source price or source variants does not reject a product; those fields use the labeled local procurement settings above. Do not fill image gaps with generated or placeholder assets.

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
  brand: "Common Chord";
  model: null;
  catalogIdentityBasis: "store-defined-generic-sku";
  imageDepictionBasis: "category-exact-reference";
  procurementBasis: "generic-equivalent-to-be-sourced";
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
    modifications: string[];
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
if (record.image.width < 1600 && record.image.height < 1600) reject("image below 1600px");
if (/\bNC\b|noncommercial/i.test(record.image.reuseBasis)) reject("non-commercial license");
if (/\bND\b|no-derivatives/i.test(record.image.reuseBasis)) reject("no-derivatives license");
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

Accept 21 distinct generic procurement products using real string-related photographs. Use only visible and source-supported distinctions; do not invent gauge or material. Use one local `Standard` sale option.

- [ ] **Step 2: Process picks**

Accept 20 distinct generic procurement products using real pick photographs. Describe gauge, material, size, or pack count only when visible or source-supported; otherwise use one local `Standard` sale option.

- [ ] **Step 3: Process capos**

Accept 20 distinct generic procurement products using real capo photographs. Distinguish trigger, yoke, partial, classical, and strap styles only when visible or source-supported.

- [ ] **Step 4: Process metronomes**

Accept 20 distinct generic procurement products using real standalone metronome photographs. Do not label tuners, watches, or phone apps as standalone metronomes.

- [ ] **Step 5: Process cases and storage**

Accept 20 distinct generic procurement products using real case, bag, stand, hanger, pedalboard-case, or organizer photographs. A pedalboard alone does not qualify as a pedalboard case.

- [ ] **Step 6: Normalize images**

For every accepted source image, create:

```text
data/products/<slug>/images/original.<source-extension>
data/products/<slug>/images/main.webp
```

Use Sharp to auto-orient the source and place the complete product onto an exact 1600×1600 pure-white WebP canvas without upscaling. Preserve aspect ratio and use containment, not cover cropping. Target 72–88% subject fill after visual review. Do not remove watermarks or logos. Reject prominent or unresolved third-party branding, cluttered/lifestyle backgrounds, props not included in the procurement unit, weak focus, and inconsistent lighting. Record resizing, padding, auto-orientation, and WebP conversion in the manifest.

- [ ] **Step 7: Generate final import JSON**

`products.json` must retain the existing v1 shape:

```json
{
  "slug": "common-chord-generic-slug",
  "name": "Store-authored generic product name",
  "brand": "Common Chord",
  "categorySlug": "capos",
  "description": "Factual paraphrase supported by the source.",
  "imageUrl": "/products/SITE-12/common-chord-generic-slug/main.webp",
  "images": ["/products/SITE-12/common-chord-generic-slug/main.webp"],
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

Before full normalization, generate a contact sheet for each category and visually approve the framing, background, focus, product match, and brand/watermark risk. A metadata-only `needsVisualReview` record cannot enter `source-manifest.json`.

- [ ] **Step 9: Commit Product-owned metadata and scripts**

Do not commit downloaded image binaries. Commit only the normalized JSON, rights/source manifest, source audit, candidate metadata, and import scripts:

```powershell
git add data/raw/product-catalog/source-audit.json data/raw/product-catalog/candidates.json data/products/products.json data/products/source-manifest.json scripts/import-open-product-catalog.ts scripts/import-products.ts
git commit -m "feat(product): replace synthetic catalog with sourced products"
```

---

### Task 3A: Calibrate storefront product-image presentation

**Owner:** Frontend

**Files:**

- Modify: `src/components/product/ProductCard.tsx`
- Modify: `src/components/product/ProductDetail.tsx`
- Modify: `src/components/product/ProductImage.tsx`
- Modify: `src/lib/client/product-image.ts` only if needed to remove category substitution
- Modify: `test/frontend/common-chord.test.ts`

- [ ] **Step 1: Write the failing presentation tests**

Assert that product cards and the primary detail gallery use square media containers and contained imagery. Assert that a failed product image renders a neutral unavailable state and does not substitute a category hero.

- [ ] **Step 2: Implement the collection-card image system**

Use a square white media surface with a subtle border, stable padding, and `object-contain`. Do not use cover cropping or category-specific decorative fallbacks. Keep the existing Common Chord typography and card spacing.

- [ ] **Step 3: Implement the detail image system**

Use a square white primary canvas with `object-contain`, stable padding, and contained square thumbnails. The main product remains fully visible at desktop and mobile widths.

- [ ] **Step 4: Implement an honest error state**

When an imported product image fails, display a neutral `Image unavailable` state with accessible text. Do not show another product or category image under the failed product's name.

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test
npm run typecheck
```

Expected: all exit 0. Commit only Frontend-owned files:

```powershell
git commit -m "fix(frontend): standardize ecommerce product imagery"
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

The QA helper must request all pages from `/api/products`, assert 101 unique slugs, assert the exact category quotas, assert every `imageUrl` resolves with HTTP 200 and an image content type, assert every decoded main image is exactly 1600×1600, assert all main hashes are unique, and assert no URL contains `placehold.co`.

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

QA captures homepage, each category-filtered product list, and five representative detail pages. Reject mismatched brands, repeated fallback images, broken images, placeholder URLs, cover-cropped products, inconsistent backgrounds, weak subject scale, and descriptions that claim unsupported specifications.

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

- Spec coverage: includes store-defined generic names, Common Chord brand, factual descriptions, local procurement prices, labeled store sale options, rights-audited category-exact images, exact category quotas, import, runtime serving, QA, and controller state.
- Contract coverage: API v1 and Prisma schema stay frozen.
- Rights coverage: public visibility alone is rejected; every image needs explicit reuse evidence.
- Data honesty: generic catalog identity, image provenance, local estimated prices, sale options, and planned stock are explicitly separated.
- Failure behavior: acquisition continues across approved open-license sources; generated or placeholder images are never used to fill gaps.
- Placeholder scan: no deferred implementation placeholders remain.
