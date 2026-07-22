/**
 * Product data import script (idempotent).
 *
 * Reads data/products/products.json and upserts categories, products,
 * and variants into the database via the generated Prisma Client.
 *
 * Usage: npx tsx scripts/import-products.ts
 * Requires DATABASE_URL in .env (loaded via dotenv).
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "../src/generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";

interface VariantData {
  sku: string;
  name: string;
  priceMinor: number;
  stock: number;
}

interface ProductData {
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  description: string;
  imageUrl: string;
  images: string[];
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  variants: VariantData[];
}

interface CategoryData {
  slug: string;
  name: string;
}

interface ProductFile {
  currency: string;
  categories: CategoryData[];
  products: ProductData[];
}

export function loadData(): ProductFile {
  const filePath = resolve(__dirname, "..", "data", "products", "products.json");
  return JSON.parse(readFileSync(filePath, "utf8")) as ProductFile;
}

export function validate(data: ProductFile): void {
  if (data.currency !== "USD") {
    throw new Error(`Unsupported product currency: ${data.currency}. Expected USD.`);
  }

  const categorySlugs = new Set(data.categories.map((c) => c.slug));
  const productSlugs = new Set<string>();
  const skus = new Set<string>();

  for (const p of data.products) {
    if (productSlugs.has(p.slug)) throw new Error(`Duplicate product slug: ${p.slug}`);
    productSlugs.add(p.slug);
    if (!categorySlugs.has(p.categorySlug)) {
      throw new Error(`Product ${p.slug} references unknown category: ${p.categorySlug}`);
    }
    if (p.variants.length < 1) throw new Error(`Product ${p.slug} has no variants`);
    for (const v of p.variants) {
      if (skus.has(v.sku)) throw new Error(`Duplicate SKU: ${v.sku}`);
      skus.add(v.sku);
      if (!Number.isInteger(v.priceMinor) || v.priceMinor < 799 || v.priceMinor > 14999) {
        throw new Error(`SKU ${v.sku} priceMinor out of range [799, 14999]: ${v.priceMinor}`);
      }
      if (!Number.isInteger(v.stock) || v.stock < 10 || v.stock > 200) {
        throw new Error(`SKU ${v.sku} stock out of range [10, 200]: ${v.stock}`);
      }
    }
  }
}

async function main(): Promise<void> {
  const data = loadData();
  validate(data);

  if (process.argv.includes("--dry-run")) {
    const categoryCounts = data.categories.map((category) => ({
      slug: category.slug,
      products: data.products.filter(
        (product) => product.categorySlug === category.slug,
      ).length,
    }));
    console.log(
      JSON.stringify(
        {
          valid: true,
          currency: data.currency,
          categories: categoryCounts,
          products: data.products.length,
          variants: data.products.reduce(
            (total, product) => total + product.variants.length,
            0,
          ),
        },
        null,
        2,
      ),
    );
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required unless --dry-run is used");
  }
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  const prisma = new PrismaClient({ adapter });

  const stats = {
    categories: 0,
    products: 0,
    variants: 0,
    archivedProducts: 0,
  };

  try {
    const categoryNameBySlug = new Map<string, string>();

    for (const c of data.categories) {
      await prisma.category.upsert({
        where: { slug: c.slug },
        update: { name: c.name },
        create: { slug: c.slug, name: c.name },
      });
      categoryNameBySlug.set(c.slug, c.name);
      stats.categories++;
    }

    for (const p of data.products) {
      const categoryName = categoryNameBySlug.get(p.categorySlug)!;
      const productFields = {
        name: p.name,
        description: p.description,
        status: p.status,
        categorySlug: p.categorySlug,
        categoryName,
        imageUrl: p.imageUrl,
        images: p.images,
        brand: p.brand,
        deletedAt: null,
      };

      const product = await prisma.product.upsert({
        where: { slug: p.slug },
        update: productFields,
        create: { slug: p.slug, ...productFields },
      });
      stats.products++;

      for (const v of p.variants) {
        const variantFields = {
          productId: product.id,
          name: v.name,
          priceMinor: v.priceMinor,
          currency: data.currency,
          stock: v.stock,
        };
        await prisma.productVariant.upsert({
          where: { sku: v.sku },
          update: variantFields,
          create: { sku: v.sku, ...variantFields },
        });
        stats.variants++;
      }
    }

    const archived = await prisma.product.updateMany({
      where: {
        slug: { notIn: data.products.map((product) => product.slug) },
        status: { not: "ARCHIVED" },
      },
      data: { status: "ARCHIVED" },
    });
    stats.archivedProducts = archived.count;

    const [dbCategories, dbProducts, dbVariants] = await Promise.all([
      prisma.category.count(),
      prisma.product.count({ where: { status: "ACTIVE", deletedAt: null } }),
      prisma.productVariant.count({
        where: { product: { status: "ACTIVE", deletedAt: null } },
      }),
    ]);

    console.log("=== Import complete ===");
    console.log(`Upserted:   ${stats.categories} categories, ${stats.products} products, ${stats.variants} variants`);
    console.log(`Archived:   ${stats.archivedProducts} products absent from the approved catalog`);
    console.log(`DB totals:  ${dbCategories} categories, ${dbProducts} active products, ${dbVariants} active-product variants`);

    const perCategory = await prisma.category.findMany({
      select: {
        slug: true,
        _count: { select: { products: { where: { status: "ACTIVE", deletedAt: null } } } },
      },
      orderBy: { slug: "asc" },
    });
    for (const c of perCategory) {
      console.log(`  ${c.slug}: ${c._count.products} products`);
    }

    const activeVariantWhere = {
      product: { status: "ACTIVE" as const, deletedAt: null },
    };
    const agg = await prisma.productVariant.aggregate({
      where: activeVariantWhere,
      _min: { priceMinor: true, stock: true },
      _max: { priceMinor: true, stock: true },
    });
    console.log(`priceMinor range: ${agg._min.priceMinor} - ${agg._max.priceMinor}`);
    console.log(`stock range:      ${agg._min.stock} - ${agg._max.stock}`);

    const currencies = await prisma.productVariant.groupBy({
      by: ["currency"],
      where: activeVariantWhere,
      _count: true,
    });
    console.log(`currencies:       ${currencies.map((c) => `${c.currency}=${c._count}`).join(", ")}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Import failed:", err);
  process.exitCode = 1;
});
