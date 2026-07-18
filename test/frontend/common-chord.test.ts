import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  isPlaceholderProductImage,
  resolveProductImage,
} from "../../src/lib/client/product-image";

describe("Common Chord product images", () => {
  const productCardSource = readFileSync(
    "src/components/product/ProductCard.tsx",
    "utf8",
  );
  const productDetailSource = readFileSync(
    "src/components/product/ProductDetail.tsx",
    "utf8",
  );
  const productImageSource = readFileSync(
    "src/components/product/ProductImage.tsx",
    "utf8",
  );

  it("identifies placehold.co image URLs", () => {
    expect(
      isPlaceholderProductImage(
        "https://placehold.co/800x800/png?text=Product",
      ),
    ).toBe(true);
  });

  it("preserves real product image URLs", () => {
    const imageUrl =
      "https://images.example.com/catalog/rosewood-metronome.webp";

    expect(resolveProductImage(imageUrl, "metronomes")).toBe(imageUrl);
  });

  it("does not disguise placeholder or empty sources as category products", () => {
    expect(
      resolveProductImage(
        "https://placehold.co/800x800/png?text=Product",
        "metronomes",
      ),
    ).toBeNull();
    expect(resolveProductImage("", "guitar-strings")).toBeNull();
  });

  it("uses a square, padded product canvas without cropping on cards", () => {
    expect(productCardSource).toContain(
      "aspect-square overflow-hidden rounded-lg border border-[var(--line)] bg-white p-4",
    );
    expect(productCardSource).toContain("object-contain");
    expect(productCardSource).not.toContain("object-cover");
  });

  it("uses square, padded product canvases without cropping on details and thumbnails", () => {
    expect(productDetailSource).toContain(
      "aspect-square overflow-hidden rounded-lg border border-[var(--line)] bg-white p-5",
    );
    expect(productDetailSource).toContain(
      "aspect-square w-20 shrink-0 overflow-hidden rounded-md border border-[var(--line)] bg-white p-2",
    );
    expect(productDetailSource.match(/object-contain/g)).toHaveLength(2);
    expect(productDetailSource).not.toContain("object-cover");
  });

  it("renders an accessible unavailable state instead of category hero fallbacks", () => {
    expect(productImageSource).not.toContain("fallbackByCategory");
    expect(productImageSource).toContain('role="img"');
    expect(productImageSource).toContain('aria-label={`${alt}: Image unavailable`}');
    expect(productImageSource).toContain("Image unavailable");
  });
});
