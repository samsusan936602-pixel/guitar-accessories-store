import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import capos from "@/app/assets/common-chord/capos.png";
import casesStorage from "@/app/assets/common-chord/cases-storage.png";
import guitarStrings from "@/app/assets/common-chord/guitar-strings.png";
import metronomes from "@/app/assets/common-chord/metronomes.png";
import picks from "@/app/assets/common-chord/picks.png";
import type { Category } from "@/lib/client/types";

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

type KnownCategorySlug = keyof typeof categoryPresentation;

const presentationOrder: KnownCategorySlug[] = [
  "capos",
  "cases-storage",
  "guitar-strings",
  "picks",
  "metronomes",
];

function isKnownCategorySlug(slug: string): slug is KnownCategorySlug {
  return slug in categoryPresentation;
}

function CategoryImage({
  image,
  name,
}: {
  image: StaticImageData;
  name: string;
}) {
  return (
    <Image
      src={image}
      alt={`${name} guitar accessories`}
      fill
      sizes="(min-width: 768px) 33vw, 100vw"
      className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
    />
  );
}

export function CategoryMosaic({
  categories,
}: {
  categories: Category[] | null;
}) {
  const knownCategories =
    categories
      ?.filter((category) => isKnownCategorySlug(category.slug))
      .sort(
        (a, b) =>
          presentationOrder.indexOf(a.slug as KnownCategorySlug) -
          presentationOrder.indexOf(b.slug as KnownCategorySlug),
      ) ?? [];

  return (
    <section
      className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
      aria-labelledby="shop-by-category"
    >
      <div className="mb-8 flex items-end justify-between gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
            Find your next essential
          </p>
          <h2
            id="shop-by-category"
            className="mt-2 font-display text-4xl font-semibold tracking-[-0.025em] text-forest sm:text-5xl"
          >
            Shop by category
          </h2>
        </div>
        <Link
          href="/products"
          className="hidden min-h-11 items-center border-b border-terracotta text-sm font-semibold text-terracotta transition-colors hover:text-forest sm:inline-flex"
        >
          See all accessories
        </Link>
      </div>

      {knownCategories.length === 0 ? (
        <div className="border-y border-line py-12">
          <p className="max-w-xl leading-7 text-forest-soft">
            Categories are temporarily unavailable. You can still browse the
            full collection.
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex min-h-11 items-center font-semibold text-terracotta underline-offset-4 hover:underline"
          >
            Browse all accessories
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 md:auto-rows-[250px] md:grid-cols-12">
          {knownCategories.map((category) => {
            const presentation =
              categoryPresentation[category.slug as KnownCategorySlug];

            return (
              <Link
                key={category.id}
                href={`/products?category=${category.slug}`}
                className={`group relative min-h-[300px] overflow-hidden rounded-lg bg-paper-strong md:min-h-0 ${presentation.className}`}
              >
                <CategoryImage
                  image={presentation.image}
                  name={category.name}
                />
                <div className="absolute inset-x-0 bottom-0 bg-forest/90 px-5 py-4 text-paper">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h3 className="font-display text-3xl font-semibold leading-none">
                        {category.name}
                      </h3>
                      <p className="mt-2 text-sm text-paper/85">
                        {presentation.tagline}
                      </p>
                    </div>
                    <p className="shrink-0 text-xs font-medium text-paper/75">
                      {category.productCount}{" "}
                      {category.productCount === 1 ? "product" : "products"}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
