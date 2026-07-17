# Common Chord Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the generic purple storefront with the approved Common Chord visual system across the shopping entry, product discovery, and product detail flow while preserving frozen API and database contracts.

**Architecture:** Keep the current Next.js App Router data flow and split the redesign into focused presentational components under `src/components`. Add a client-safe product image resolver so every current `placehold.co` URL maps to a generated local category image without changing product records. Use existing server fetchers, URL filters, cart context, and route structure unchanged.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, `next/font`, Lucide React, Vitest, Playwright Test.

---

## File map and ownership

### Site Controller

- Modify `package.json` and `package-lock.json`: add the icon and browser-test dependencies used by the redesign.
- Modify `site-status.yaml` and `docs/agent-memory/current-state.yaml` only after verified phase transitions.

### QA

- Create `test/frontend/common-chord.test.ts`: pure unit tests for product image fallback behavior.
- Create `test/e2e/common-chord.spec.ts`: shopping-path and responsive assertions.
- Update `reports/qa-self-review.md` only after executing the final gate.

### Frontend

- Create `src/app/assets/common-chord/*.png`: generated hero and five category images.
- Create `src/lib/client/product-image.ts`: deterministic local fallback resolver.
- Create `src/components/product/ProductImage.tsx`: shared image component with error fallback.
- Create `src/components/layout/BrandMark.tsx`: Common Chord wordmark.
- Create `src/components/layout/AnnouncementBar.tsx`: shipping and return reassurance.
- Modify `src/app/globals.css`: visual tokens, focus, texture, reduced motion.
- Modify `src/app/layout.tsx`: fonts and brand metadata.
- Modify `src/components/layout/Header.tsx`: responsive Common Chord navigation.
- Modify `src/components/layout/Footer.tsx`: accurate category and account navigation.
- Create `src/components/home/HomeHero.tsx`: approved hero composition.
- Create `src/components/home/CategoryMosaic.tsx`: five image-led category entries.
- Create `src/components/home/StarterKits.tsx`: query-backed scenario links.
- Create `src/components/home/TrustStrip.tsx`: reassurance and testimonial.
- Modify `src/app/page.tsx`: compose the redesigned homepage.
- Modify `src/components/product/ProductCard.tsx`: Common Chord card styling.
- Modify `src/components/product/ProductGrid.tsx`: responsive spacing.
- Modify `src/app/products/ProductsContent.tsx`: improved list hierarchy and mobile filters.
- Modify `src/components/product/VariantSelector.tsx`: accessible selected and unavailable states.
- Modify `src/components/product/ProductDetail.tsx`: approved purchase hierarchy.
- Modify `src/app/products/[slug]/page.tsx`: breadcrumb and page framing.
- Modify `src/components/ui/EmptyState.tsx`, `src/components/ui/LoadingSpinner.tsx`, and `src/components/ui/Toast.tsx`: shared visual states.

### Frozen, read-only files

- `openapi.yaml`
- `prisma/schema.prisma`
- `src/app/api/**`
- `src/server/**`
- `data/products/**`

## Task 1: Add the approved icon dependency

**Owner:** Site Controller

**Files:**

- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Capture the dependency baseline**

Run:

```powershell
npm ls lucide-react @playwright/test --depth=0
```

Expected: non-zero exit because at least one required package is not installed.

- [ ] **Step 2: Add Lucide React and the browser test runner**

Run:

```powershell
npm install lucide-react
npm install --save-dev @playwright/test
```

Expected: both commands exit 0; package files contain `lucide-react` and
`@playwright/test`.

- [ ] **Step 3: Install the Chromium test browser**

Run:

```powershell
npx playwright install chromium
```

Expected: exit 0 with Chromium available to Playwright Test.

- [ ] **Step 4: Verify dependency resolution**

Run:

```powershell
npm ls lucide-react @playwright/test --depth=0
```

Expected: exit 0 with one resolved version of each package.

- [ ] **Step 5: Commit the controller-owned dependency change**

```powershell
git add package.json package-lock.json
git commit -m "chore(controller): add storefront icon dependency"
```

Expected: one commit containing only the package files.

## Task 2: Write failing image fallback and shopping-path tests

**Owner:** QA

**Files:**

- Create: `test/frontend/common-chord.test.ts`
- Create: `test/e2e/common-chord.spec.ts`

- [ ] **Step 1: Write the product image resolver tests**

Create `test/frontend/common-chord.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  isPlaceholderProductImage,
  resolveProductImage,
} from "../../src/lib/client/product-image";

describe("Common Chord product imagery", () => {
  it("detects the imported placeholder host", () => {
    expect(
      isPlaceholderProductImage(
        "https://placehold.co/600x600/1f2937/f9fafb?text=Capo",
      ),
    ).toBe(true);
  });

  it("keeps a usable product image URL", () => {
    expect(
      resolveProductImage(
        "https://images.example.com/capo.png",
        "capos",
      ),
    ).toBe("https://images.example.com/capo.png");
  });

  it.each([
    ["capos", "capos"],
    ["cases-storage", "cases-storage"],
    ["guitar-strings", "guitar-strings"],
    ["metronomes", "metronomes"],
    ["picks", "picks"],
  ])("uses a local fallback for %s", (category, expectedFragment) => {
    expect(
      resolveProductImage(
        "https://placehold.co/600x600/1f2937/f9fafb?text=Product",
        category,
      ),
    ).toContain(expectedFragment);
  });
});
```

- [ ] **Step 2: Run the unit test and verify it fails**

Run:

```powershell
npx vitest run test/frontend/common-chord.test.ts
```

Expected: FAIL because `src/lib/client/product-image.ts` does not exist.

- [ ] **Step 3: Write the browser acceptance test**

Create `test/e2e/common-chord.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

test.describe("Common Chord storefront", () => {
  test("supports the primary shopping path", async ({ page }) => {
    await page.goto("http://localhost:3199/");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Ready when inspiration shows up.",
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Shop everyday gear" }))
      .toHaveAttribute("href", "/products");
    await expect(page.locator('img[src*="placehold.co"]')).toHaveCount(0);

    await page.getByRole("link", { name: "Shop everyday gear" }).click();
    await expect(page).toHaveURL(/\/products/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Everyday gear",
    );
    await expect(page.locator('img[src*="placehold.co"]')).toHaveCount(0);

    await page.locator('a[href^="/products/"]').first().click();
    await expect(page.getByRole("button", { name: "Add to Cart" }))
      .toBeVisible();
    await expect(page.getByText("Free shipping over $50")).toBeVisible();
  });

  test("keeps the mobile navigation and content within the viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("http://localhost:3199/");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});
```

- [ ] **Step 4: Start the existing build and verify the old design fails**

Run:

```powershell
$listener = Get-NetTCPConnection -LocalPort 3199 -State Listen -ErrorAction SilentlyContinue
if (-not $listener) {
  $server = Start-Process -FilePath "npx.cmd" `
    -ArgumentList @("next", "start", "-p", "3199") `
    -WorkingDirectory "D:\codex-project\web12" `
    -WindowStyle Hidden `
    -PassThru
}
npx playwright test test/e2e/common-chord.spec.ts --project=chromium
```

Expected: FAIL on the missing Common Chord heading and on placeholder image URLs.
Stop only the process started by this step after capturing the result:

```powershell
if ($server) {
  Stop-Process -Id $server.Id
}
```

- [ ] **Step 5: Commit QA-owned failing tests**

```powershell
git add test/frontend/common-chord.test.ts test/e2e/common-chord.spec.ts
git commit -m "test(qa): define Common Chord storefront acceptance"
```

Expected: one commit containing only the two QA test files.

## Task 3: Create the image system and generated visual assets

**Owner:** Frontend

**Files:**

- Create: `src/app/assets/common-chord/hero-rehearsal.png`
- Create: `src/app/assets/common-chord/capos.png`
- Create: `src/app/assets/common-chord/cases-storage.png`
- Create: `src/app/assets/common-chord/guitar-strings.png`
- Create: `src/app/assets/common-chord/metronomes.png`
- Create: `src/app/assets/common-chord/picks.png`
- Create: `src/lib/client/product-image.ts`
- Create: `src/components/product/ProductImage.tsx`

- [ ] **Step 1: Generate the hero image**

Use the selected visual target
`docs/superpowers/specs/assets/common-chord-homepage-selected.png` as a
reference and generate one 1920×1050 image with this exact art direction:

```text
Authentic documentary lifestyle photograph for Common Chord, a warm guitar
accessories shop. Three diverse adult friends rehearsing in a bright sunlit
apartment studio, acoustic and electric guitar visible, natural candid
expressions. Foreground wooden table holds unbranded strings, a black capo,
colorful picks, a compact tuner, and a coiled woven cable. Warm parchment,
sage, terracotta, forest green, natural wood and textile palette. Leave calm
negative space on the left for website copy. No text, logos, watermarks,
celebrity likenesses, distorted hands, or fake product brands.
```

Save the accepted result to
`src/app/assets/common-chord/hero-rehearsal.png`.

- [ ] **Step 2: Generate five square category images**

Generate one independent 1200×1200 product photograph for each target below.
Use the same warm natural-light studio treatment and require: `no text, logos,
watermarks, hands, or fake brands`.

```text
capos.png: a premium matte-black guitar capo attached to an acoustic fretboard
cases-storage.png: a well-made black guitar gig bag on a patterned rehearsal-room rug
guitar-strings.png: coiled bronze and nickel guitar strings on a warm wooden workbench
metronomes.png: a tactile wooden mechanical metronome beside a small houseplant
picks.png: varied tortoiseshell and translucent guitar picks on wood and folded cloth
```

Save each accepted result under `src/app/assets/common-chord/`.

- [ ] **Step 3: Implement deterministic image resolution**

Create `src/lib/client/product-image.ts`:

```ts
import type { StaticImageData } from "next/image";
import capos from "../../app/assets/common-chord/capos.png";
import casesStorage from "../../app/assets/common-chord/cases-storage.png";
import guitarStrings from "../../app/assets/common-chord/guitar-strings.png";
import metronomes from "../../app/assets/common-chord/metronomes.png";
import picks from "../../app/assets/common-chord/picks.png";

const fallbackByCategory: Record<string, StaticImageData | string> = {
  capos,
  "cases-storage": casesStorage,
  "guitar-strings": guitarStrings,
  metronomes,
  picks,
};

export function isPlaceholderProductImage(url: string): boolean {
  try {
    return new URL(url).hostname === "placehold.co";
  } catch {
    return true;
  }
}

export function resolveProductImage(
  url: string,
  categorySlug: string,
): string {
  if (!isPlaceholderProductImage(url)) return url;
  const fallback = fallbackByCategory[categorySlug] ?? guitarStrings;
  return typeof fallback === "string" ? fallback : fallback.src;
}
```

- [ ] **Step 4: Run the unit test**

Run:

```powershell
npx vitest run test/frontend/common-chord.test.ts
```

Expected: PASS for all seven cases.

- [ ] **Step 5: Create the reusable product image component**

Create `src/components/product/ProductImage.tsx`:

```tsx
"use client";

import Image from "next/image";
import { useState } from "react";
import { resolveProductImage } from "@/lib/client/product-image";

interface ProductImageProps {
  src: string;
  alt: string;
  categorySlug: string;
  priority?: boolean;
  sizes: string;
  className?: string;
}

export function ProductImage({
  src,
  alt,
  categorySlug,
  priority = false,
  sizes,
  className,
}: ProductImageProps) {
  const fallback = resolveProductImage("", categorySlug);
  const [currentSrc, setCurrentSrc] = useState(
    resolveProductImage(src, categorySlug),
  );

  return (
    <Image
      src={currentSrc}
      alt={alt}
      fill
      priority={priority}
      sizes={sizes}
      className={className}
      onError={() => setCurrentSrc(fallback)}
    />
  );
}
```

- [ ] **Step 6: Commit the Frontend image foundation**

```powershell
git add src/app/assets/common-chord src/lib/client/product-image.ts src/components/product/ProductImage.tsx
git commit -m "feat(frontend): add Common Chord product imagery"
```

Expected: one Frontend commit containing only image assets and image helpers.

## Task 4: Implement the Common Chord design foundation and global shell

**Owner:** Frontend

**Files:**

- Create: `src/components/layout/BrandMark.tsx`
- Create: `src/components/layout/AnnouncementBar.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`
- Modify: `src/components/layout/Header.tsx`
- Modify: `src/components/layout/Footer.tsx`

- [ ] **Step 1: Add global tokens and interaction defaults**

Replace `src/app/globals.css` with:

```css
@import "tailwindcss";

@theme inline {
  --font-sans: var(--font-body);
  --font-display: var(--font-heading);
}

:root {
  --paper: #f5f0e6;
  --paper-strong: #ebe4d6;
  --forest: #18352b;
  --forest-soft: #2e5144;
  --terracotta: #a45132;
  --sage: #aab6a4;
  --ink: #17231f;
  --muted: #66736d;
  --line: #d8d1c4;
}

@layer base {
  * {
    border-color: var(--line);
  }

  html {
    background: var(--paper);
    color: var(--ink);
    scroll-behavior: smooth;
  }

  body {
    min-width: 320px;
    background:
      radial-gradient(circle at 20% 0%, rgb(255 255 255 / 55%), transparent 38rem),
      var(--paper);
    color: var(--ink);
    text-rendering: optimizeLegibility;
  }

  :focus-visible {
    outline: 3px solid var(--terracotta);
    outline-offset: 3px;
  }

  ::selection {
    background: var(--sage);
    color: var(--forest);
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
```

- [ ] **Step 2: Create the brand and announcement components**

Create `src/components/layout/BrandMark.tsx`:

```tsx
import Link from "next/link";

export function BrandMark() {
  return (
    <Link href="/" className="group inline-flex flex-col leading-none">
      <span className="font-display text-[1.7rem] font-semibold tracking-[-0.035em] text-[var(--forest)]">
        Common Chord
      </span>
      <span className="mt-1 text-[0.64rem] font-semibold uppercase tracking-[0.15em] text-[var(--terracotta)]">
        Made for the music in your life
      </span>
    </Link>
  );
}
```

Create `src/components/layout/AnnouncementBar.tsx`:

```tsx
import { RotateCcw, Truck } from "lucide-react";

export function AnnouncementBar() {
  return (
    <div className="bg-[var(--forest)] px-4 py-2 text-[0.72rem] font-medium text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-5 sm:gap-8">
        <span className="inline-flex items-center gap-2">
          <Truck aria-hidden="true" className="size-3.5" />
          Free shipping on orders over $50
        </span>
        <span className="inline-flex items-center gap-2">
          <RotateCcw aria-hidden="true" className="size-3.5" />
          30-day returns
        </span>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Apply fonts and brand metadata**

Update `src/app/layout.tsx` to load `Cormorant_Garamond` for
`--font-heading` and `DM_Sans` for `--font-body`, set the body class to both
font variables, render `AnnouncementBar` before `Header`, and replace metadata
with:

```ts
export const metadata: Metadata = {
  title: {
    default: "Common Chord — Guitar Accessories for Everyday Musicians",
    template: "%s | Common Chord",
  },
  description:
    "Thoughtfully chosen guitar accessories for practice, rehearsal, and everyday playing.",
  metadataBase: new URL("https://common-chord.example.invalid"),
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Common Chord",
  },
};
```

The body classes must include:

```tsx
<body className={`${dmSans.variable} ${cormorant.variable} font-sans`}>
```

- [ ] **Step 4: Rebuild the responsive header**

In `src/components/layout/Header.tsx`:

- use `BrandMark`, `Search`, `UserRound`, `ShoppingBag`, `Menu`, and `X`;
- keep the existing `useAuth`, `useCart`, search submission, account links,
  logout, and mobile-open state;
- render desktop links for `/products`, `/products?sort=newest`,
  `/products?category=guitar-strings`, and `/products?category=cases-storage`;
- label the mobile toggle `Open menu` or `Close menu`;
- keep the search input label and placeholder;
- close the mobile menu after navigation;
- use forest, paper, line, and terracotta tokens instead of indigo/gray tokens.

The navigation array must be:

```ts
const primaryLinks = [
  { href: "/products", label: "Shop" },
  { href: "/#starter-kits", label: "Starter Kits" },
  { href: "/products?category=guitar-strings", label: "Practice & Care" },
  { href: "/#stories", label: "Stories" },
];
```

- [ ] **Step 5: Rebuild the footer with valid destinations**

In `src/components/layout/Footer.tsx`, use `BrandMark` and render:

```ts
const footerGroups = [
  {
    title: "Shop",
    links: [
      ["All accessories", "/products"],
      ["Capos", "/products?category=capos"],
      ["Strings", "/products?category=guitar-strings"],
      ["Picks", "/products?category=picks"],
      ["Metronomes", "/products?category=metronomes"],
      ["Cases & storage", "/products?category=cases-storage"],
    ],
  },
  {
    title: "Starter kits",
    links: [
      ["Fresh strings & tune-up", "/products?category=guitar-strings"],
      ["First rehearsal", "/products?category=cases-storage"],
    ],
  },
  {
    title: "Account",
    links: [
      ["Sign in", "/auth/login"],
      ["Create account", "/auth/register"],
      ["Order history", "/account/orders"],
    ],
  },
];
```

Render Help and Company items as plain text when no route exists. Do not render
`href="#"`. Use `© 2026 Common Chord`.

- [ ] **Step 6: Run static gates**

Run:

```powershell
npm run typecheck
npm run build
```

Expected: both commands exit 0.

- [ ] **Step 7: Commit the global shell**

```powershell
git add src/app/globals.css src/app/layout.tsx src/components/layout
git commit -m "feat(frontend): establish Common Chord shell"
```

Expected: one Frontend commit containing only global shell files.

## Task 5: Build the approved homepage

**Owner:** Frontend

**Files:**

- Create: `src/components/home/HomeHero.tsx`
- Create: `src/components/home/CategoryMosaic.tsx`
- Create: `src/components/home/StarterKits.tsx`
- Create: `src/components/home/TrustStrip.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Create the image-led hero**

Create `src/components/home/HomeHero.tsx` with the generated
`hero-rehearsal.png`, an accessible `<h1>Ready when inspiration shows up.</h1>`,
the copy `Thoughtfully chosen accessories that help you practice, play, and
sound your best—every day.`, a primary `/products` link named
`Shop everyday gear`, and a secondary
`/products?category=guitar-strings` link named `Explore starter kits`.

Use a 12-column desktop grid with copy in columns 1–5 and image in columns
5–13; at mobile widths, stack copy above an aspect-[4/3] image. Use
`priority`, a responsive `sizes` value, and no image overlay that reduces text
contrast.

- [ ] **Step 2: Create the category mosaic**

Create `src/components/home/CategoryMosaic.tsx` with this explicit mapping:

```ts
const categoryPresentation = {
  capos: {
    tagline: "Find your key.",
    image: capos,
    className: "md:col-span-4 md:row-span-1",
  },
  "cases-storage": {
    tagline: "Protect your gear.",
    image: casesStorage,
    className: "md:col-span-4 md:row-span-1",
  },
  picks: {
    tagline: "Feel the difference.",
    image: picks,
    className: "md:col-span-4 md:row-span-1",
  },
  metronomes: {
    tagline: "Better timing. Better playing.",
    image: metronomes,
    className: "md:col-span-4 md:row-span-1",
  },
  "guitar-strings": {
    tagline: "Tone that inspires.",
    image: guitarStrings,
    className: "md:col-span-4 md:row-span-2",
  },
} as const;
```

Receive the existing `Category[]`, filter to known slugs, and render every
link with the category name, tagline, and product count. Use real `Image`
components with `sizes`; retain a simple text recovery message when categories
are unavailable.

- [ ] **Step 3: Create query-backed starter kits and trust content**

Create `src/components/home/StarterKits.tsx` with exactly two links:

```ts
const kits = [
  {
    name: "Fresh strings & tune-up",
    description: "Everything you need for a quick refresh.",
    price: "From $7.99",
    href: "/products?category=guitar-strings",
  },
  {
    name: "First rehearsal",
    description: "Practical essentials for playing with others.",
    price: "Build your own",
    href: "/products?category=cases-storage",
  },
];
```

Create `src/components/home/TrustStrip.tsx` with shipping, returns, and the
testimonial:

```text
“Common Chord has the little things that make a huge difference.”
— Marcus H., Nashville
```

Do not add ratings or claims of thousands of customers.
Render the starter kit section with `id="starter-kits"` and the testimonial
section with `id="stories"` so the header fragment links have valid targets.

- [ ] **Step 4: Compose the new homepage**

Update `src/app/page.tsx` to keep the existing parallel data fetch and compose:

```tsx
<HomeHero />
<CategoryMosaic categories={categories} />
<section aria-labelledby="featured-products">
  <div>
    <p>Everyday essentials</p>
    <h2 id="featured-products">Small upgrades, big difference.</h2>
    <Link href="/products">Shop all accessories</Link>
  </div>
  {featuredProducts === null ? (
    <p>Products are temporarily unavailable. Browse the full collection.</p>
  ) : (
    <ProductGrid products={featuredProducts.slice(0, 4)} />
  )}
</section>
<StarterKits />
<TrustStrip />
```

Replace homepage metadata with Common Chord copy and do not change the server
fetch signatures.

- [ ] **Step 5: Run the homepage acceptance assertions**

Run:

```powershell
npx playwright test test/e2e/common-chord.spec.ts --project=chromium --grep "primary shopping path"
```

Expected: homepage assertions PASS; later list/detail assertions may still
fail until Task 6.

- [ ] **Step 6: Commit the homepage**

```powershell
git add src/app/page.tsx src/components/home
git commit -m "feat(frontend): redesign Common Chord homepage"
```

Expected: one Frontend commit containing only homepage files.

## Task 6: Redesign product discovery, details, and shared states

**Owner:** Frontend

**Files:**

- Modify: `src/components/product/ProductCard.tsx`
- Modify: `src/components/product/ProductGrid.tsx`
- Modify: `src/app/products/ProductsContent.tsx`
- Modify: `src/components/product/VariantSelector.tsx`
- Modify: `src/components/product/ProductDetail.tsx`
- Modify: `src/app/products/[slug]/page.tsx`
- Modify: `src/components/ui/EmptyState.tsx`
- Modify: `src/components/ui/LoadingSpinner.tsx`
- Modify: `src/components/ui/Toast.tsx`

- [ ] **Step 1: Adopt `ProductImage` in product cards**

Replace the image block in `src/components/product/ProductCard.tsx` with:

```tsx
<div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-[var(--paper-strong)]">
  <ProductImage
    src={product.imageUrl}
    alt={product.name}
    categorySlug={product.categorySlug}
    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
    className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
  />
</div>
```

Keep name, category, and minimum price from existing data. Use
terracotta category text, forest hover text, and tabular price numerals. Do not
add reviews, badges, or invented availability.

- [ ] **Step 2: Improve grid and list hierarchy**

Update `ProductGrid` to:

```tsx
<div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-12">
  {products.map((product) => (
    <ProductCard key={product.id} product={product} />
  ))}
</div>
```

In `ProductsContent`, change the H1 to `Everyday gear`, add the visible result
count, group category/sort controls separately from the price form, and place
the filter section in a bordered paper surface. Preserve every URL parameter,
request sequence guard, loading state, error state, and `loadMore` behavior.
At widths below `sm`, render a `Filters` disclosure button with
`aria-expanded`; hide/show the same controls without creating a second state
model.

- [ ] **Step 3: Strengthen variant and purchase states**

In `VariantSelector.tsx`, ensure each option button includes:

```tsx
aria-pressed={selectedId === variant.id}
disabled={!variant.available}
```

Selected styles must include forest border, pale sage background, and
`Selected` visually-hidden text. Unavailable options must include
`Unavailable` text and not rely on opacity alone.

- [ ] **Step 4: Recompose product detail**

In `ProductDetail.tsx`:

- use `ProductImage` for the primary image and thumbnails;
- use a 12-column desktop grid with imagery in columns 1–7 and purchase
  content in columns 8–13;
- keep all current variant, quantity, async add-to-cart, toast, and stock logic;
- add the static reassurance lines `Free shipping over $50`,
  `30-day returns`, and `Questions? We’re musicians too.`;
- render `Out of stock` when there is no available variant;
- keep the Add to Cart accessible name unchanged.

The reassurance block must be:

```tsx
<dl className="grid gap-3 border-y py-5 text-sm sm:grid-cols-3">
  <div><dt className="font-semibold">Delivery</dt><dd>Free shipping over $50</dd></div>
  <div><dt className="font-semibold">Returns</dt><dd>30-day returns</dd></div>
  <div><dt className="font-semibold">Help</dt><dd>Questions? We’re musicians too.</dd></div>
</dl>
```

- [ ] **Step 5: Align breadcrumbs and shared states**

Update `src/app/products/[slug]/page.tsx` breadcrumbs with
`aria-label="Breadcrumb"` and forest/terracotta focus styles. Update
`EmptyState`, `LoadingSpinner`, and `Toast` to use Common Chord tokens while
keeping their public props and behavior unchanged.

- [ ] **Step 6: Run functional and static gates**

Run:

```powershell
npx vitest run test/frontend/common-chord.test.ts
npm run typecheck
npm run build
npx playwright test test/e2e/common-chord.spec.ts --project=chromium
```

Expected: all commands exit 0 and both E2E cases PASS.

- [ ] **Step 7: Commit discovery and detail changes**

```powershell
git add src/app/products src/components/product src/components/ui
git commit -m "feat(frontend): redesign product shopping flow"
```

Expected: one Frontend commit containing only product-page and shared-state
files.

## Task 7: Perform visual, responsive, and accessibility self-review

**Owner:** QA

**Files:**

- Modify: `reports/qa-self-review.md`
- Create: `docs/test-results/common-chord/desktop-home.png`
- Create: `docs/test-results/common-chord/mobile-home.png`
- Create: `docs/test-results/common-chord/desktop-products.png`
- Create: `docs/test-results/common-chord/desktop-product-detail.png`

- [ ] **Step 1: Capture a fresh baseline**

Build and start the production server:

```powershell
npm run build
npx next start -p 3199
```

Expected: Next.js serves `http://localhost:3199`.

- [ ] **Step 2: Run every automated gate**

Run:

```powershell
npm run typecheck
npm run build
npx vitest run test/frontend/common-chord.test.ts
npx playwright test test/e2e/common-chord.spec.ts --project=chromium
```

Expected: every command exits 0.

- [ ] **Step 3: Capture desktop and mobile evidence**

Use Playwright at 1440×1100 for `/`, `/products`, and one live product detail
route. Use 390×844 for `/`. Save the four accepted screenshots under
`docs/test-results/common-chord/` with the exact filenames listed above.
Reject blank, loading, broken-image, or cropped screenshots.

- [ ] **Step 4: Compare the implementation to the approved source**

Compare the 1440px homepage screenshot with
`docs/superpowers/specs/assets/common-chord-homepage-selected.png` in one
visual review. Verify:

```text
brand and headline hierarchy match the source direction
hero crop preserves people, instruments, and foreground accessories
paper/forest/terracotta palette is consistent
category mosaic is image-led and not a grid of generic bordered cards
product cards have stable images and readable prices
no broken image icons or placehold.co requests are visible
footer contains no href="#" links
390px viewport has no horizontal overflow
focus rings are visible for header, filters, variants, and Add to Cart
```

Any visual mismatch is returned to Frontend; QA does not edit business code.

- [ ] **Step 5: Record fresh QA evidence**

Append a Common Chord redesign section to `reports/qa-self-review.md` with:

```text
scope: homepage, product list, product detail, responsive shell
commands: exact commands from Step 2
exit codes: one per command
working directory: D:\codex-project\web12
timestamp: ISO 8601 with Asia/Shanghai offset
screenshots: four exact evidence paths
contract hash: SHA256 of openapi.yaml
result: PASS, PASS_WITH_CONCERNS, or FAIL
```

Do not copy credentials, cookies, tokens, or test-user PII into the report.

- [ ] **Step 6: Commit QA evidence**

```powershell
git add test reports/qa-self-review.md docs/test-results/common-chord
git commit -m "test(qa): verify Common Chord redesign"
```

Expected: one QA commit containing only tests, report updates, and evidence.

## Task 8: Integrate and return to user review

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

- [ ] **Step 2: Verify the clean integration state**

Run:

```powershell
git status --short
git log --oneline -8
```

Expected: no uncommitted files from this plan and separate controller,
Frontend, and QA commits.

- [ ] **Step 3: Update operational and persistent facts**

Set `site-status.yaml` to `SELF_REVIEW` while QA is running. Only after a fresh
QA PASS or accepted PASS_WITH_CONCERNS, set it to `USER_REVIEW`, close
`T-FE-REDESIGN-001`, and add the new QA evidence reference.

Add a verified Common Chord redesign fact to
`docs/agent-memory/current-state.yaml` only after the implementation commit and
QA evidence exist. Include the exact evidence paths and timestamp.

- [ ] **Step 4: Commit controller integration state**

```powershell
git add site-status.yaml docs/agent-memory/current-state.yaml
git commit -m "chore(controller): return redesign to user review"
```

Expected: one controller commit containing only state files.

- [ ] **Step 5: Handoff**

Return the local preview URL first:

```text
http://localhost:3199
```

Report the QA result, contract hash, screenshot evidence, and any remaining
concerns. Do not deploy; production deployment still requires explicit user
authorization.
