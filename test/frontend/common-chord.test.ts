import { describe, expect, it } from "vitest";

import {
  isPlaceholderProductImage,
  resolveProductImage,
} from "../../src/lib/client/product-image";

describe("Common Chord product images", () => {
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

  it.each([
    "capos",
    "cases-storage",
    "guitar-strings",
    "metronomes",
    "picks",
  ])("uses a local %s fallback for placeholder images", (categorySlug) => {
    const result = resolveProductImage(
      "https://placehold.co/800x800/png?text=Product",
      categorySlug,
    );

    expect(result).toContain(categorySlug);
    expect(result).toMatch(/^\//);
  });
});
