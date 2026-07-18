"use client";

import Image from "next/image";
import { useState } from "react";

import { resolveProductImage } from "../../lib/client/product-image";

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
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const unavailable =
    resolvedSource === null || failedSource === resolvedSource;

  if (unavailable) {
    return (
      <div
        role="img"
        aria-label={`${alt}: Image unavailable`}
        className="absolute inset-0 flex items-center justify-center bg-neutral-50 px-3 text-center text-xs font-medium text-neutral-500"
      >
        Image unavailable
      </div>
    );
  }

  const isRemoteSource =
    resolvedSource.startsWith("http://") ||
    resolvedSource.startsWith("https://");

  return (
    <Image
      fill
      src={resolvedSource}
      alt={alt}
      priority={priority}
      sizes={sizes}
      className={className}
      unoptimized={isRemoteSource}
      onError={() => setFailedSource(resolvedSource)}
    />
  );
}
