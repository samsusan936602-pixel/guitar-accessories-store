"use client";

import Image from "next/image";
import { useState } from "react";

import {
  fallbackByCategory,
  resolveProductImage,
} from "../../lib/client/product-image";

interface ProductImageProps {
  src: string;
  alt: string;
  categorySlug: string;
  priority?: boolean;
  sizes?: string;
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
  const fallback =
    fallbackByCategory[categorySlug] ?? fallbackByCategory["guitar-strings"];
  const [imageSource, setImageSource] = useState(() =>
    resolveProductImage(src, categorySlug),
  );

  return (
    <Image
      fill
      src={imageSource}
      alt={alt}
      priority={priority}
      sizes={sizes}
      className={className}
      onError={() => {
        setImageSource((currentSource) =>
          currentSource === fallback ? currentSource : fallback,
        );
      }}
    />
  );
}
