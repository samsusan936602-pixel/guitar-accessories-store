import { readFileSync } from "node:fs";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProductImage } from "../../src/components/product/ProductImage";
import {
  isPlaceholderProductImage,
  resolveProductImage,
} from "../../src/lib/client/product-image";

const hookHarness = vi.hoisted(() => ({
  initialized: false,
  value: null as unknown,
}));

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();

  return {
    ...react,
    useState<T>(initialValue: T) {
      if (!hookHarness.initialized) {
        hookHarness.value = initialValue;
        hookHarness.initialized = true;
      }

      const setValue = (nextValue: T | ((current: T) => T)) => {
        hookHarness.value =
          typeof nextValue === "function"
            ? (nextValue as (current: T) => T)(hookHarness.value as T)
            : nextValue;
      };

      return [hookHarness.value as T, setValue] as const;
    },
  };
});

vi.mock("next/image", () => ({
  default: function MockNextImage() {
    return null;
  },
}));

(globalThis as typeof globalThis & { React: typeof React }).React = React;

interface RenderedImageProps {
  src: string;
  alt: string;
  onError: () => void;
}

interface UnavailableProps {
  role: string;
  "aria-label": string;
  children: string;
  onError?: () => void;
}

describe("JASNGUY QUAVENTA product images", () => {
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

  beforeEach(() => {
    hookHarness.initialized = false;
    hookHarness.value = null;
  });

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
    "foo",
    "catalog/product.jpg",
    "//images.example.com/product.jpg",
    "ftp://images.example.com/product.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,abc",
    "https://",
    "https:images.example.com/product.jpg",
    "http:/images.example.com/product.jpg",
  ])("rejects unsupported product image source %s", (imageUrl) => {
    expect(resolveProductImage(imageUrl, "capos")).toBeNull();
  });

  it.each([
    ["  /catalog/product.jpg  ", "/catalog/product.jpg"],
    [
      "  https://images.example.com/catalog/product.jpg  ",
      "https://images.example.com/catalog/product.jpg",
    ],
    [
      " http://images.example.com/catalog/product.jpg ",
      "http://images.example.com/catalog/product.jpg",
    ],
  ])("normalizes supported product image source %s", (imageUrl, expected) => {
    expect(resolveProductImage(imageUrl, "capos")).toBe(expected);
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

  it("passes a normal product URL to Next Image", () => {
    const imageUrl =
      "https://images.example.com/catalog/rosewood-metronome.webp";
    const rendered = ProductImage({
      src: imageUrl,
      alt: "Rosewood metronome",
      categorySlug: "metronomes",
    });

    expect(React.isValidElement<RenderedImageProps>(rendered)).toBe(true);
    if (!React.isValidElement<RenderedImageProps>(rendered)) {
      throw new Error("Expected ProductImage to render Next Image");
    }

    expect(typeof rendered.type).toBe("function");
    expect(rendered.props.src).toBe(imageUrl);
    expect(rendered.props.alt).toBe("Rosewood metronome");
  });

  it("switches a failed Next Image to an accessible unavailable state", () => {
    const props = {
      src: "https://images.example.com/catalog/broken-product.webp",
      alt: "Unavailable guitar capo",
      categorySlug: "capos",
    };
    const image = ProductImage(props);

    expect(React.isValidElement<RenderedImageProps>(image)).toBe(true);
    if (!React.isValidElement<RenderedImageProps>(image)) {
      throw new Error("Expected ProductImage to render Next Image first");
    }

    image.props.onError();

    const unavailable = ProductImage(props);
    expect(React.isValidElement<UnavailableProps>(unavailable)).toBe(true);
    if (!React.isValidElement<UnavailableProps>(unavailable)) {
      throw new Error("Expected an unavailable image state");
    }

    expect(unavailable.type).toBe("div");
    expect(unavailable.props.role).toBe("img");
    expect(unavailable.props["aria-label"]).toBe(
      "Unavailable guitar capo: Image unavailable",
    );
    expect(unavailable.props.children).toBe("Image unavailable");
    expect(unavailable.props.onError).toBeUndefined();
  });
});
