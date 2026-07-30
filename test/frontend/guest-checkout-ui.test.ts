import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("guest checkout UI contract", () => {
  it("removes the login gate from cart and checkout", () => {
    const cart = readFileSync("src/app/cart/page.tsx", "utf8");
    const checkout = readFileSync(
      "src/app/checkout/page.tsx",
      "utf8",
    );

    expect(cart).not.toContain('title="Please sign in"');
    expect(checkout).not.toContain('title="Please sign in"');
    expect(cart).toContain('title="Your cart is empty"');
    expect(checkout).toContain('title="Your cart is empty"');
  });

  it("mounts Stripe Embedded Checkout", () => {
    const checkout = readFileSync(
      "src/app/checkout/page.tsx",
      "utf8",
    );

    expect(checkout).toContain("EmbeddedCheckoutProvider");
    expect(checkout).toContain("<EmbeddedCheckout");
    expect(checkout).toContain("createCheckoutSession");
  });

  it("retains a shipping and tax order summary", () => {
    const summary = readFileSync(
      "src/components/cart/CartSummary.tsx",
      "utf8",
    );

    expect(summary).toContain("$50");
    expect(summary).toContain("$7.95");
    expect(summary).toContain("Calculated by Stripe");
  });

  it("includes a safe payment return page", () => {
    const returnPage = readFileSync(
      "src/app/checkout/return/page.tsx",
      "utf8",
    );

    expect(returnPage).toContain("getCheckoutSessionStatus");
    expect(returnPage).toContain("Order confirmed");
    expect(returnPage).not.toContain("localStorage");
  });
});
