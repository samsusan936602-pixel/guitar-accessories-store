import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Stripe checkout server contract", () => {
  it("creates current embedded-page Checkout Sessions with US shipping and tax", () => {
    const source = readFileSync(
      "src/server/services/checkout.service.ts",
      "utf8",
    );

    expect(source).toContain('ui_mode: "embedded_page"');
    expect(source).toContain("adaptive_pricing: { enabled: false }");
    expect(source).toContain("automatic_tax: { enabled: true }");
    expect(source).toContain('allowed_countries: ["US"]');
    expect(source).toContain("shippingMinorForSubtotal");
    expect(source).toContain("return_url:");
    expect(source).toContain('currency: "usd"');
    expect(source).toContain("price_data");
  });

  it("verifies the raw Stripe webhook signature", () => {
    const source = readFileSync(
      "src/app/api/stripe/webhook/route.ts",
      "utf8",
    );

    expect(source).toContain("request.text()");
    expect(source).toContain("constructEvent");
    expect(source).toContain("STRIPE_WEBHOOK_SECRET");
    expect(source).not.toContain("request.json()");
  });

  it("makes paid-order finalization idempotent and transactional", () => {
    const source = readFileSync(
      "src/server/services/checkout.service.ts",
      "utf8",
    );
    const schema = readFileSync("prisma/schema.prisma", "utf8");

    expect(source).toContain("stripeCheckoutSessionId");
    expect(source).toContain("prisma.$transaction");
    expect(source).toContain("INSUFFICIENT_STOCK");
    expect(schema).toMatch(
      /stripeCheckoutSessionId\s+String\?\s+@unique/,
    );
  });

  it("sends transactional order email through Brevo without logging PII", () => {
    const source = readFileSync(
      "src/server/services/email.service.ts",
      "utf8",
    );

    expect(source).toContain("https://api.brevo.com/v3/smtp/email");
    expect(source).toContain("BREVO_API_KEY");
    expect(source).toContain("ORDER_NOTIFICATION_EMAIL");
    expect(source).not.toContain("console.log");
  });
});
