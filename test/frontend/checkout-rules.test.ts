import { describe, expect, it } from "vitest";

import {
  CHECKOUT_CURRENCY,
  FREE_SHIPPING_THRESHOLD_MINOR,
  STANDARD_SHIPPING_MINOR,
  shippingMinorForSubtotal,
} from "../../src/lib/server/checkout-rules";

describe("checkout commercial rules", () => {
  it("uses USD only", () => {
    expect(CHECKOUT_CURRENCY).toBe("USD");
  });

  it("charges 795 cents below the free-shipping threshold", () => {
    expect(STANDARD_SHIPPING_MINOR).toBe(795);
    expect(shippingMinorForSubtotal(0)).toBe(795);
    expect(shippingMinorForSubtotal(4_999)).toBe(795);
  });

  it("uses free shipping from 5000 cents", () => {
    expect(FREE_SHIPPING_THRESHOLD_MINOR).toBe(5_000);
    expect(shippingMinorForSubtotal(5_000)).toBe(0);
    expect(shippingMinorForSubtotal(25_000)).toBe(0);
  });

  it("rejects invalid subtotals", () => {
    expect(() => shippingMinorForSubtotal(-1)).toThrow(
      "INVALID_SUBTOTAL",
    );
    expect(() => shippingMinorForSubtotal(1.5)).toThrow(
      "INVALID_SUBTOTAL",
    );
  });
});
