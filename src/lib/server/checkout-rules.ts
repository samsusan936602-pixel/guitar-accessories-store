export const CHECKOUT_CURRENCY = "USD";
export const FREE_SHIPPING_THRESHOLD_MINOR = 5_000;
export const STANDARD_SHIPPING_MINOR = 795;

export function shippingMinorForSubtotal(subtotalMinor: number): number {
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0) {
    throw new Error("INVALID_SUBTOTAL");
  }

  return subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR
    ? 0
    : STANDARD_SHIPPING_MINOR;
}
