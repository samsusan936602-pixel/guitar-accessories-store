import Stripe from "stripe";

let stripeClient: Stripe | null = null;

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`MISSING_${name}`);
  }
  return value;
}

export function getStripe(): Stripe {
  if (!stripeClient) {
    stripeClient = new Stripe(requiredEnvironment("STRIPE_SECRET_KEY"), {
      apiVersion: "2026-07-29.dahlia",
      maxNetworkRetries: 2,
      timeout: 10_000,
    });
  }
  return stripeClient;
}

export function getStripePublishableKey(): string {
  return requiredEnvironment("STRIPE_PUBLISHABLE_KEY");
}

export function getStripeWebhookSecret(): string {
  return requiredEnvironment("STRIPE_WEBHOOK_SECRET");
}
