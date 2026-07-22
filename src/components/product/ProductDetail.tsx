"use client";

import { useState } from "react";
import type { Product, ProductVariant } from "@/lib/client/types";
import { formatPrice } from "@/lib/utils";
import { VariantSelector } from "./VariantSelector";
import { ProductImage } from "./ProductImage";
import { useCart } from "@/contexts/CartContext";
import { showToast } from "@/components/ui/Toast";

interface ProductDetailProps {
  product: Product;
}

export function ProductDetail({ product }: ProductDetailProps) {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    product.variants.find((variant) => variant.available) ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const { addToCart } = useCart();

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    const maxQuantity = Math.max(1, Math.min(variant.stock, 20));
    setQuantity((current) => Math.min(Math.max(current, 1), maxQuantity));
  };

  const handleAddToCart = async () => {
    if (!selectedVariant) return;
    setAdding(true);
    try {
      await addToCart(selectedVariant.id, quantity);
      showToast(`${product.name} added to cart`, "success");
    } catch {
      showToast("Failed to add to cart", "error");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="aspect-square overflow-hidden rounded-lg border border-[var(--line)] bg-white p-5">
          <div className="relative h-full w-full">
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              categorySlug={product.categorySlug}
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-contain"
              priority
            />
          </div>
        </div>
        {product.images && product.images.length > 1 && (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {product.images.map((image, index) => (
              <div
                key={`${image}-${index}`}
                className="aspect-square w-20 shrink-0 overflow-hidden rounded-md border border-[var(--line)] bg-white p-2"
              >
                <div className="relative h-full w-full">
                  <ProductImage
                    src={image}
                    alt={`${product.name}, view ${index + 1}`}
                    categorySlug={product.categorySlug}
                    sizes="80px"
                    className="object-contain"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6 lg:col-span-5 lg:pt-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--terracotta)]">
            {product.categoryName}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-[var(--forest)] sm:text-5xl">
            {product.name}
          </h1>
          {product.brand && (
            <p className="mt-2 text-sm text-[var(--forest-soft)]">by {product.brand}</p>
          )}
        </div>

        <p className="text-3xl font-semibold tabular-nums text-[var(--ink)]">
          {selectedVariant
            ? formatPrice(selectedVariant.priceMinor, selectedVariant.currency)
            : formatPrice(product.variants[0]?.priceMinor ?? 0, product.variants[0]?.currency)}
        </p>

        <div>
          <h2 className="text-sm font-semibold text-[var(--forest)]">Description</h2>
          <p className="mt-2 text-base leading-7 text-[var(--forest-soft)]">
            {product.description}
          </p>
        </div>

        <VariantSelector
          variants={product.variants}
          selectedId={selectedVariant?.id ?? null}
          onSelect={handleSelectVariant}
        />

        {selectedVariant ? (
          <p className="text-sm text-[var(--forest-soft)]">
            SKU: {selectedVariant.sku}
            {selectedVariant.stock > 0 && ` · ${selectedVariant.stock} in stock`}
          </p>
        ) : (
          <p className="font-semibold text-[var(--terracotta)]" role="status">
            Out of stock
          </p>
        )}

        <div className="flex items-center gap-4">
          <label
            htmlFor="product-quantity"
            className="text-sm font-semibold text-[var(--forest)]"
          >
            Qty
          </label>
          <select
            id="product-quantity"
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
            disabled={!selectedVariant}
            className="min-h-11 rounded-md border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] disabled:cursor-not-allowed"
          >
            {Array.from(
              { length: Math.min(selectedVariant?.stock ?? 10, 20) },
              (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {index + 1}
                </option>
              ),
            )}
          </select>
        </div>

        <button
          type="button"
          aria-label="Add to Cart"
          onClick={handleAddToCart}
          disabled={!selectedVariant || !selectedVariant.available || adding}
          className="min-h-12 w-full rounded-lg bg-[var(--forest)] px-6 py-3 text-base font-semibold text-[var(--paper)] transition-colors hover:bg-[var(--forest-soft)] disabled:cursor-not-allowed disabled:bg-[var(--muted)]"
        >
          {adding ? "Adding..." : "Add to Cart"}
        </button>

        <dl className="grid gap-3 border-y border-[var(--line)] py-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="font-semibold text-[var(--forest)]">Delivery</dt>
            <dd className="mt-1 text-[var(--forest-soft)]">Free shipping over $50</dd>
          </div>
          <div>
            <dt className="font-semibold text-[var(--forest)]">Returns</dt>
            <dd className="mt-1 text-[var(--forest-soft)]">30-day returns</dd>
          </div>
          <div>
            <dt className="font-semibold text-[var(--forest)]">Help</dt>
            <dd className="mt-1 text-[var(--forest-soft)]">
              Questions? We’re musicians too.
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
