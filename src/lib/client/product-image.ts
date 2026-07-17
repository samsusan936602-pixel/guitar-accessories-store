import type { StaticImageData } from "next/image";

import capos from "../../app/assets/common-chord/capos.png";
import casesStorage from "../../app/assets/common-chord/cases-storage.png";
import guitarStrings from "../../app/assets/common-chord/guitar-strings.png";
import metronomes from "../../app/assets/common-chord/metronomes.png";
import picks from "../../app/assets/common-chord/picks.png";

export const fallbackByCategory: Record<string, StaticImageData | string> = {
  capos,
  "cases-storage": casesStorage,
  "guitar-strings": guitarStrings,
  metronomes,
  picks,
};

export function isPlaceholderProductImage(imageUrl: string): boolean {
  try {
    return new URL(imageUrl).hostname === "placehold.co";
  } catch {
    return true;
  }
}

export function resolveProductImage(
  imageUrl: string,
  categorySlug: string,
): StaticImageData | string {
  if (!isPlaceholderProductImage(imageUrl)) {
    return imageUrl;
  }

  return fallbackByCategory[categorySlug] ?? guitarStrings;
}
