import Link from "next/link";
import type { Product } from "@/lib/client/types";
import { formatPrice } from "@/lib/utils";
import { ProductImage } from "./ProductImage";

export function ProductCard({ product }: { product: Product }) {
  const price =
    product.variants.length > 0
      ? Math.min(...product.variants.map((variant) => variant.priceMinor))
      : 0;

  return (
    <Link href={`/products/${product.slug}`} className="group block rounded-lg">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-[var(--paper-strong)]">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          categorySlug={product.categorySlug}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
        />
      </div>
      <div className="mt-4 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--terracotta)]">
          {product.categoryName}
        </p>
        <h3 className="line-clamp-2 font-medium leading-snug text-[var(--ink)] transition-colors group-hover:text-[var(--forest-soft)]">
          {product.name}
        </h3>
        <p className="pt-1 text-base font-semibold tabular-nums text-[var(--forest)]">
          {formatPrice(price)}
        </p>
      </div>
    </Link>
  );
}
