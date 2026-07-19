import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const EVIDENCE_DIR = path.join(
  ROOT,
  "data",
  "products",
  "open-license-candidates",
);
const PRODUCTS_FILE = path.join(ROOT, "data", "products", "products.json");
const ATTRIBUTIONS_FILE = path.join(
  ROOT,
  "data",
  "products",
  "image-attributions.json",
);
const CATEGORIES = [
  "guitar-strings",
  "picks",
  "capos",
  "metronomes",
  "cases-storage",
];

interface ImportProduct {
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  description: string;
  imageUrl: string;
  images: string[];
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  variants: Array<{
    sku: string;
    name: string;
    priceMinor: number;
    stock: number;
  }>;
}

interface Attribution {
  auditId: string;
  imageUrl: string;
  author: string;
  license: string;
  licenseURL: string;
  sourcePage: string;
  changes: string;
}

async function readJson<T = Record<string, unknown>>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

async function writeJsonAtomic(file: string, value: unknown) {
  const temp = `${file}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temp, file);
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const [candidates, accepted, importReady, attributions] = await Promise.all([
    readJson<{ catalogReady: boolean; status: string }>(
      path.join(EVIDENCE_DIR, "candidates.json"),
    ),
    readJson<{ gatePassed: boolean }>(
      path.join(EVIDENCE_DIR, "accepted-manifest.json"),
    ),
    readJson<{
      currency: string;
      categories: Array<{ slug: string; name: string }>;
      products: ImportProduct[];
    }>(path.join(EVIDENCE_DIR, "import-ready.json")),
    readJson<{
      schemaVersion: number;
      generatedAt: string;
      integrationRequired: boolean;
      integrationNotes: string[];
      attributions: Attribution[];
    }>(path.join(EVIDENCE_DIR, "attributions.json")),
  ]);

  assert(candidates.catalogReady === true, "Evidence catalogReady gate is closed");
  assert(candidates.status === "USER_REVIEW", "Evidence catalog is not user-review ready");
  assert(accepted.gatePassed === true, "Accepted-manifest gate is closed");
  assert(importReady.currency === "USD", "Formal catalog currency must be USD");
  assert(importReady.products?.length === 101, "Formal catalog must contain 101 products");
  assert(
    attributions.attributions?.length === importReady.products.length,
    "Attribution count must match product count",
  );

  const categoryCounts = Object.fromEntries(
    CATEGORIES.map((slug) => [
      slug,
      importReady.products.filter((product) => product.categorySlug === slug)
        .length,
    ]),
  );
  for (const slug of CATEGORIES) {
    assert(categoryCounts[slug] >= 20, `${slug} has fewer than 20 products`);
  }

  const slugs = new Set<string>();
  const skus = new Set<string>();
  const imageUrls = new Set<string>();
  const products = importReady.products.map((product) => {
    assert(CATEGORIES.includes(product.categorySlug), `Unknown category: ${product.categorySlug}`);
    assert(!slugs.has(product.slug), `Duplicate product slug: ${product.slug}`);
    slugs.add(product.slug);
    assert(/^https:\/\//.test(product.imageUrl), `Non-HTTPS image: ${product.slug}`);
    assert(!/placehold|placeholder/i.test(product.imageUrl), `Placeholder image: ${product.slug}`);
    assert(product.images?.length === 1, `Expected one approved image: ${product.slug}`);
    assert(product.images[0] === product.imageUrl, `Image mapping mismatch: ${product.slug}`);
    assert(!imageUrls.has(product.imageUrl), `Duplicate approved image: ${product.imageUrl}`);
    imageUrls.add(product.imageUrl);
    assert(product.variants?.length === 1, `Expected one exact-SKU variant: ${product.slug}`);
    const variant = product.variants[0];
    assert(!skus.has(variant.sku), `Duplicate SKU: ${variant.sku}`);
    skus.add(variant.sku);
    assert(
      Number.isInteger(variant.priceMinor) &&
        variant.priceMinor >= 799 &&
        variant.priceMinor <= 14999,
      `Price out of range: ${variant.sku}`,
    );
    assert(
      Number.isInteger(variant.stock) &&
        variant.stock >= 10 &&
        variant.stock <= 200,
      `Stock out of range: ${variant.sku}`,
    );
    return { ...product, status: "ACTIVE" };
  });

  const attributedImages = new Set(
    attributions.attributions.map((attribution) => attribution.imageUrl),
  );
  for (const imageUrl of imageUrls) {
    assert(attributedImages.has(imageUrl), `Missing attribution: ${imageUrl}`);
  }

  const formalCatalog = {
    currency: "USD",
    categories: importReady.categories,
    products,
  };
  const formalAttributions = {
    ...attributions,
    catalogFile: "data/products/products.json",
    generatedFrom:
      "data/products/open-license-candidates/accepted-manifest.json",
  };

  await Promise.all([
    writeJsonAtomic(PRODUCTS_FILE, formalCatalog),
    writeJsonAtomic(ATTRIBUTIONS_FILE, formalAttributions),
  ]);

  console.log(
    JSON.stringify(
      {
        products: products.length,
        categories: categoryCounts,
        currency: formalCatalog.currency,
        status: "ACTIVE",
        attributions: formalAttributions.attributions.length,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
