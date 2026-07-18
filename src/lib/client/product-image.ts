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
  const source = imageUrl.trim();
  if (!source || source.startsWith("//")) {
    return null;
  }

  if (source.startsWith("/")) {
    return source;
  }

  if (!source.startsWith("http://") && !source.startsWith("https://")) {
    return null;
  }

  try {
    const url = new URL(source);
    return url.hostname === "placehold.co" ? null : source;
  } catch {
    return null;
  }
}
