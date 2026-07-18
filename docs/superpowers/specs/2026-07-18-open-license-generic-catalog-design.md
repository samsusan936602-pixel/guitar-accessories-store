# Open-License Generic Product Catalog Design

## Goal

Replace all 101 synthetic product images with real, category-exact photographs that have explicit commercial reuse rights, while turning the catalog into honest Common Chord generic procurement SKUs. The store will not claim that a photograph depicts a specific manufacturer product unless that identity is independently licensed and sourced.

## Approved approach

Three approaches were evaluated:

1. Exact branded products from affiliate feeds. This gives the strongest product-to-image identity but cannot be completed without merchant approvals.
2. Exact branded products from Open Icecat. Coverage is broad, but the Open Content License restriction is incompatible with this AI-assisted commercial workflow.
3. Open-license photographs plus store-defined generic procurement SKUs. This can be completed without new accounts and keeps the rights and identity claims honest.

The user directed the controller to finish without further source-selection questions. Approach 3 is therefore approved for continuous execution.

## Catalog model

The catalog contains exactly 101 active products:

- 21 guitar-string products
- 20 pick products
- 20 capo products
- 20 metronome products
- 20 case/storage products

Each product is a distinct Common Chord procurement target. A product may differ by visible form, intended use, style, color, packaging form, or another characteristic that the image and source page support. The catalog must not invent invisible technical specifications or performance claims.

Every source-manifest record uses:

- `catalogIdentityBasis: "store-defined-generic-sku"`
- `imageDepictionBasis: "category-exact-reference"`
- `pricingBasis: "local-procurement-estimate"`
- `inventoryBasis: "local-purchase-plan"`
- `variantBasis: "local-standard-option"` unless a separately authorized source supports another option
- `procurementBasis: "generic-equivalent-to-be-sourced"`

The storefront brand is `Common Chord`. Source creators, photographed trademarks, and source titles are never represented as the product manufacturer. Images with prominent or unresolved third-party product branding are rejected.

## Image and rights rules

Every accepted image must:

- come from an item-level landing page that states its license;
- be a real camera photograph of a physical product, with source-page evidence that supports that classification;
- use CC0, Public Domain, CC BY, or CC BY-SA terms that allow commercial reuse;
- be at least 800 pixels on one axis;
- visibly depict the assigned accessory category;
- be free of watermarks and prominent third-party branding;
- have a recorded creator, landing URL, original URL, license URL, attribution, dimensions, retrieval timestamp, and SHA-256;
- be downloaded from the original asset URL, never from a search thumbnail or proxy.

CC BY and CC BY-SA images record that auto-orientation, resizing, cropping when necessary for ordinary framing, and WebP conversion occurred. CC BY-SA attribution and license information must remain available in the catalog manifest and storefront attribution surface. No watermark or logo is removed.

AI-generated images, AI background replacement, generative fill, 3D renders, illustrations, composites that alter the product, and placeholders are prohibited. Permitted processing is limited to auto-orientation, non-generative resizing, white-canvas padding, ordinary non-destructive framing, and format conversion.

## Ecommerce image system

The main-image standard follows the shared patterns used by mature marketplaces and independent commerce platforms:

- a square 1600×1600 output canvas;
- a pure white product canvas for collection and primary detail images;
- the entire product visible, centered, and normally filling 72–88% of the canvas;
- consistent neutral lighting and accurate color;
- no unrelated props, lifestyle scene, text overlay, watermark, promotional badge, or decorative background;
- one unique main photograph for each SKU;
- source resolution at least 1600 pixels on the longest side;
- `object-contain` presentation with a stable safe area, never `object-cover` cropping.

Small products such as picks may use an included pack or a clean group arrangement when that is the procurement unit. Cases and stands use the same square canvas and are scaled by their longest dimension rather than cropped.

Lifestyle and in-use photographs are optional secondary media only. They do not replace the clean primary image.

The product-card and detail-page media containers use a square aspect ratio, white surface, subtle boundary, and category-independent fallback state. Import validation rejects duplicate main assets, and the frontend must not silently replace broken product images with a repeated category hero.

## Product content rules

Names and descriptions are store-authored generic merchandising content. They are limited to visible characteristics, category, and ordinary intended use. They do not copy source marketing text or claim a pictured brand, exact material, gauge, mechanism, compatibility, certification, country of origin, or performance unless the evidence supports it.

Prices are estimated in USD according to category, visible construction, and expected procurement tier. Stock is a planned purchase quantity according to estimated unit cost and turnover. These values are not claimed as source price or source inventory. Each product has at least one `Standard` sale option.

## Data flow

1. Audit permitted source domains, robots rules, and image terms.
2. Build a candidate pool larger than the required quota.
3. Reject weak-license, low-resolution, watermarked, branded, duplicate, or category-mismatched images.
4. Visually review contact sheets, then download originals and generate 1600×1600 white-canvas WebP files without upscaling.
5. Generate `source-manifest.json` and the existing v1 `products.json`.
6. Dry-run validation checks quotas, rights, hashes, local image files, prices, stock, and variants.
7. The approved import script publishes local images and upserts the catalog.
8. QA verifies API counts, HTTP image delivery, category pages, detail pages, descriptions, attribution evidence, and the absence of placeholders.

## Error handling

A failed download, missing license, bad decode, source image smaller than 1600 pixels, duplicate asset, prominent brand, category mismatch, cluttered background, weak focus, inconsistent framing, or insufficient subject fill rejects that candidate and advances to the next candidate. The pipeline uses a request delay and resumable local metadata so interrupted acquisition does not repeat completed requests.

The import is atomic at the validation boundary: no database or public-image writes occur in dry-run mode, and a failed validation prevents import.

## Testing and completion

Completion requires:

- exactly 101 products with the required category quotas;
- 101 locally published, decodable product images;
- every main image is exactly 1600×1600 with a white canvas and a visually reviewed centered product;
- zero placeholder or generated image URLs;
- zero missing rights records;
- no unresolved prominent third-party branding;
- import dry-run and real import exit 0;
- API verification returns 101 unique products and 101 successful image responses;
- TypeScript, production build, and storefront E2E pass;
- frozen OpenAPI SHA-256 remains unchanged.

The site returns to `USER_REVIEW` only after Product self-check and QA evidence pass.

## Self-review

- No placeholders or deferred decisions remain.
- Generic SKU identity is explicitly separated from image provenance.
- Commercial image rights and required modifications are recorded.
- The 101-product quota, import path, failure behavior, and QA gate are unambiguous.
- API v1 and Prisma remain frozen.
