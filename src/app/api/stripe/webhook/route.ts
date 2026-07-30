import { NextRequest, NextResponse } from "next/server";

import {
  getStripe,
  getStripeWebhookSecret,
} from "@/lib/server/stripe";
import {
  expireCheckout,
  finalizePaidCheckout,
} from "@/server/services/checkout.service";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 },
    );
  }

  let event;
  try {
    const rawBody = await request.text();
    event = getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET ||
        getStripeWebhookSecret(),
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 },
    );
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      await finalizePaidCheckout(event.data.object.id);
    } else if (event.type === "checkout.session.expired") {
      await expireCheckout(event.data.object.id);
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
