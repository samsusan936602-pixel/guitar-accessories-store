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
  const resolvedSource = resolveProductImage(src, categorySlug);
  const fallback =
    fallbackByCategory[categorySlug] ?? fallbackByCategory["guitar-strings"];
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const displaySource =
    failedSource === resolvedSource ? fallback : resolvedSource;
  const isRemoteSource =
    typeof displaySource === "string" &&
    (displaySource.startsWith("http://") ||
      displaySource.startsWith("https://"));

  return (
    <Image
      fill
      src={displaySource}
      alt={alt}
      priority={priority}
      sizes={sizes}
      className={className}
      unoptimized={isRemoteSource}
      onError={() => {
        if (displaySource !== fallback && typeof resolvedSource === "string") {
          setFailedSource(resolvedSource);
        }
      }}
    />
  );
}
