export function isPlaceholderProductImage(imageUrl: string): boolean {
  const source = imageUrl.trim();
  if (!source) {
    return true;
  }

  try {
    return new URL(source).hostname === "placehold.co";
  } catch {
    return false;
  }
}

export function resolveProductImage(
  imageUrl: string,
  _categorySlug: string,
): string | null {
  if (!isPlaceholderProductImage(imageUrl)) {
    return imageUrl;
  }

  return null;
}
