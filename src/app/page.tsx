import type { Metadata } from "next";
import Link from "next/link";
import { CategoryMosaic } from "@/components/home/CategoryMosaic";
import { HomeHero } from "@/components/home/HomeHero";
import { StarterKits } from "@/components/home/StarterKits";
import { TrustStrip } from "@/components/home/TrustStrip";
import { ProductGrid } from "@/components/product/ProductGrid";
import { fetchFeaturedProducts, fetchCategories } from "@/app/_lib/server-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "JASNGUY QUAVENTA — Guitar Accessories for Everyday Musicians",
  },
  description:
    "Thoughtfully chosen guitar accessories for practice, rehearsal, and everyday playing.",
  openGraph: {
    title: "JASNGUY QUAVENTA — Guitar Accessories for Everyday Musicians",
    description:
      "Thoughtfully chosen guitar accessories for practice, rehearsal, and everyday playing.",
  },
};

export default async function HomePage() {
  const [featuredProducts, categories] = await Promise.all([
    fetchFeaturedProducts(8),
    fetchCategories(),
  ]);

  return (
    <>
      <HomeHero />
      <CategoryMosaic categories={categories} />
      <section
        className="mx-auto max-w-[1440px] border-t border-line px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
        aria-labelledby="featured-products"
      >
        <div className="mb-9 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
              Everyday essentials
            </p>
            <h2
              id="featured-products"
              className="mt-2 max-w-xl font-display text-4xl font-semibold tracking-[-0.025em] text-forest sm:text-5xl"
            >
              Small upgrades, big difference.
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-11 w-fit items-center border-b border-terracotta text-sm font-semibold text-terracotta transition-colors hover:text-forest"
          >
            Shop all accessories
          </Link>
        </div>
        {featuredProducts === null ? (
          <p className="border-y border-line py-10 leading-7 text-forest-soft">
            Products are temporarily unavailable.{" "}
            <Link
              href="/products"
              className="font-semibold text-terracotta underline-offset-4 hover:underline"
            >
              Browse the full collection.
            </Link>
          </p>
        ) : (
          <ProductGrid products={featuredProducts.slice(0, 4)} />
        )}
      </section>
      <StarterKits />
      <TrustStrip />
    </>
  );
}
