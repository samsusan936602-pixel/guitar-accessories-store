import { createHash } from "node:crypto";
import { z } from "zod";
import type Stripe from "stripe";

import {
  CheckoutRecordStatus,
  Prisma,
  ProductStatus,
} from "@/generated/prisma";
import type { CartOwner } from "@/lib/server/cart-owner";
import {
  CHECKOUT_CURRENCY,
  shippingMinorForSubtotal,
} from "@/lib/checkout-rules";
import { prisma } from "@/lib/server/prisma";
import {
  getStripe,
  getStripePublishableKey,
} from "@/lib/server/stripe";
import { getOrCreateCart } from "@/server/services/cart.service";
import {
  sendPaidOrderEmails,
  type PaidOrderEmailInput,
} from "@/server/services/email.service";

const snapshotItemSchema = z.object({
  variantId: z.string().min(1),
  sku: z.string().min(1),
  productName: z.string().min(1),
  variantName: z.string().min(1),
  priceMinor: z.number().int().nonnegative(),
  quantity: z.number().int().min(1).max(99),
  imageUrl: z.string(),
});

const checkoutSnapshotSchema = z.object({
  cartId: z.string().min(1),
  currency: z.literal(CHECKOUT_CURRENCY),
  items: z.array(snapshotItemSchema).min(1),
});

type CheckoutSnapshot = z.infer<typeof checkoutSnapshotSchema>;

export interface CheckoutSessionClientConfig {
  clientSecret: string;
  publishableKey: string;
}

export interface CheckoutSessionSafeStatus {
  status: "open" | "complete" | "expired";
  paymentStatus: "paid" | "unpaid" | "no_payment_required";
  orderId: string | null;
}

function siteUrl(): string {
  const configured = process.env.SITE_URL?.trim();
  const value =
    configured ||
    (process.env.NODE_ENV === "production"
      ? ""
      : "http://localhost:3199");
  if (!value) {
    throw new Error("MISSING_SITE_URL");
  }

  const url = new URL(value);
  if (
    process.env.NODE_ENV === "production" &&
    url.protocol !== "https:"
  ) {
    throw new Error("INVALID_SITE_URL");
  }
  return url.origin;
}

function fingerprint(snapshot: CheckoutSnapshot): string {
  return createHash("sha256")
    .update(JSON.stringify(snapshot), "utf8")
    .digest("hex");
}

function ownerKeyHash(owner: CartOwner): string {
  return createHash("sha256")
    .update(owner.ownerKey, "utf8")
    .digest("hex");
}

async function currentCartSnapshot(
  owner: CartOwner,
): Promise<{
  snapshot: CheckoutSnapshot;
  subtotalMinor: number;
}> {
  const cart = await getOrCreateCart(owner);
  const current = await prisma.cart.findUnique({
    where: { id: cart.id },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          variant: {
            include: {
              product: {
                select: {
                  name: true,
                  imageUrl: true,
                  status: true,
                  deletedAt: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!current || current.items.length === 0) {
    throw new Error("CART_EMPTY");
  }

  const items = current.items.map((item) => {
    if (
      item.variant.currency !== CHECKOUT_CURRENCY ||
      item.variant.product.status !== ProductStatus.ACTIVE ||
      item.variant.product.deletedAt ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      throw new Error("CART_NOT_CHECKOUT_READY");
    }
    if (item.variant.stock < item.quantity) {
      throw new Error("INSUFFICIENT_STOCK");
    }

    return {
      variantId: item.variantId,
      sku: item.variant.sku,
      productName: item.variant.product.name,
      variantName: item.variant.name,
      priceMinor: item.variant.priceMinor,
      quantity: item.quantity,
      imageUrl: item.variant.product.imageUrl,
    };
  });
  const subtotalMinor = items.reduce(
    (total, item) => total + item.priceMinor * item.quantity,
    0,
  );

  return {
    snapshot: checkoutSnapshotSchema.parse({
      cartId: current.id,
      currency: CHECKOUT_CURRENCY,
      items,
    }),
    subtotalMinor,
  };
}

async function reusableSession(
  stripeSessionId: string | null,
): Promise<Stripe.Checkout.Session | null> {
  if (!stripeSessionId) {
    return null;
  }

  try {
    const session =
      await getStripe().checkout.sessions.retrieve(stripeSessionId);
    return session.status === "open" || session.status === "complete"
      ? session
      : null;
  } catch {
    return null;
  }
}

export async function createEmbeddedCheckout(
  owner: CartOwner,
): Promise<CheckoutSessionClientConfig> {
  const { snapshot, subtotalMinor } =
    await currentCartSnapshot(owner);
  const shippingMinor = shippingMinorForSubtotal(subtotalMinor);
  const cartFingerprint = fingerprint(snapshot);
  let record = await prisma.checkoutRecord.upsert({
    where: {
      ownerKey_cartFingerprint: {
        ownerKey: owner.ownerKey,
        cartFingerprint,
      },
    },
    update: {
      cartId: snapshot.cartId,
      cartSnapshot: snapshot as Prisma.InputJsonValue,
      currency: CHECKOUT_CURRENCY,
      subtotalMinor,
      shippingMinor,
    },
    create: {
      ownerKey: owner.ownerKey,
      cartId: snapshot.cartId,
      cartFingerprint,
      cartSnapshot: snapshot as Prisma.InputJsonValue,
      currency: CHECKOUT_CURRENCY,
      subtotalMinor,
      shippingMinor,
    },
  });

  const existingSession = await reusableSession(
    record.stripeSessionId,
  );
  if (existingSession?.client_secret) {
    return {
      clientSecret: existingSession.client_secret,
      publishableKey: getStripePublishableKey(),
    };
  }

  record = await prisma.checkoutRecord.update({
    where: { id: record.id },
    data: {
      attempt: { increment: 1 },
      status: CheckoutRecordStatus.OPEN,
    },
  });

  const stripeSession = await getStripe().checkout.sessions.create(
    {
      ui_mode: "embedded_page",
      mode: "payment",
      adaptive_pricing: { enabled: false },
      automatic_tax: { enabled: true },
      billing_address_collection: "required",
      customer_creation: "always",
      line_items: snapshot.items.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: "usd",
          unit_amount: item.priceMinor,
          tax_behavior: "exclusive",
          product_data: {
            name: item.productName,
            description: item.variantName,
            metadata: {
              variant_id: item.variantId,
              sku: item.sku,
            },
          },
        },
      })),
      shipping_address_collection: {
        allowed_countries: ["US"],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name:
              shippingMinor === 0
                ? "Free standard shipping"
                : "Standard shipping",
            fixed_amount: {
              amount: shippingMinor,
              currency: "usd",
            },
            tax_behavior: "exclusive",
            tax_code: "txcd_92010001",
            delivery_estimate: {
              minimum: { unit: "business_day", value: 3 },
              maximum: { unit: "business_day", value: 7 },
            },
          },
        },
      ],
      metadata: {
        checkout_record_id: record.id,
        cart_id: snapshot.cartId,
        owner_key_hash: ownerKeyHash(owner),
      },
      payment_intent_data: {
        metadata: {
          checkout_record_id: record.id,
        },
      },
      return_url: `${siteUrl()}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    },
    {
      idempotencyKey: `checkout:${record.id}:${record.attempt}`,
    },
  );

  if (!stripeSession.client_secret) {
    throw new Error("STRIPE_CLIENT_SECRET_MISSING");
  }

  await prisma.checkoutRecord.update({
    where: { id: record.id },
    data: {
      stripeSessionId: stripeSession.id,
      status: CheckoutRecordStatus.OPEN,
    },
  });

  return {
    clientSecret: stripeSession.client_secret,
    publishableKey: getStripePublishableKey(),
  };
}

export async function getCheckoutSessionStatus(
  owner: CartOwner,
  stripeSessionId: string,
): Promise<CheckoutSessionSafeStatus> {
  const record = await prisma.checkoutRecord.findFirst({
    where: {
      stripeSessionId,
      ownerKey: owner.ownerKey,
    },
    select: { id: true },
  });
  if (!record) {
    throw new Error("NOT_FOUND");
  }

  const [session, order] = await Promise.all([
    getStripe().checkout.sessions.retrieve(stripeSessionId),
    prisma.order.findUnique({
      where: { stripeCheckoutSessionId: stripeSessionId },
      select: { id: true },
    }),
  ]);
  let paymentStatus: CheckoutSessionSafeStatus["paymentStatus"] =
    "unpaid";
  if (session.payment_status === "paid") {
    paymentStatus = "paid";
  } else if (session.payment_status === "no_payment_required") {
    paymentStatus = "no_payment_required";
  }

  return {
    status: session.status ?? "open",
    paymentStatus,
    orderId: order?.id ?? null,
  };
}

function paidOrderEmail(
  orderId: string,
  snapshot: CheckoutSnapshot,
  session: Stripe.Checkout.Session,
): PaidOrderEmailInput {
  const customerEmail =
    session.customer_details?.email ?? session.customer_email;
  const shipping =
    session.collected_information?.shipping_details ?? null;
  if (!customerEmail || !shipping?.address) {
    throw new Error("CUSTOMER_DETAILS_MISSING");
  }
  if (shipping.address.country !== "US") {
    throw new Error("SHIPPING_COUNTRY_NOT_ALLOWED");
  }

  return {
    orderId,
    customerEmail,
    customerName:
      shipping.name ||
      session.customer_details?.name ||
      "Customer",
    subtotalMinor: session.amount_subtotal ?? 0,
    shippingMinor: session.total_details?.amount_shipping ?? 0,
    taxMinor: session.total_details?.amount_tax ?? 0,
    totalMinor: session.amount_total ?? 0,
    currency: (session.currency ?? "usd").toUpperCase(),
    shippingAddress: {
      line1: shipping.address.line1 ?? "",
      line2: shipping.address.line2,
      city: shipping.address.city ?? "",
      region: shipping.address.state,
      postalCode: shipping.address.postal_code ?? "",
      countryCode: shipping.address.country ?? "",
    },
    items: snapshot.items.map((item) => ({
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      quantity: item.quantity,
      lineTotal: item.priceMinor * item.quantity,
    })),
  };
}

export async function finalizePaidCheckout(
  stripeCheckoutSessionId: string,
): Promise<string | null> {
  const existing = await prisma.order.findUnique({
    where: { stripeCheckoutSessionId },
    select: { id: true },
  });
  if (existing) {
    return existing.id;
  }

  const session =
    await getStripe().checkout.sessions.retrieve(
      stripeCheckoutSessionId,
    );
  if (
    session.payment_status !== "paid" &&
    session.payment_status !== "no_payment_required"
  ) {
    return null;
  }

  const record = await prisma.checkoutRecord.findUnique({
    where: { stripeSessionId: stripeCheckoutSessionId },
  });
  if (!record) {
    return null;
  }
  const snapshot = checkoutSnapshotSchema.parse(record.cartSnapshot);
  const emailInput = paidOrderEmail("", snapshot, session);
  if (
    emailInput.currency !== CHECKOUT_CURRENCY ||
    emailInput.subtotalMinor !== record.subtotalMinor ||
    emailInput.shippingMinor !== record.shippingMinor
  ) {
    throw new Error("CHECKOUT_TOTAL_MISMATCH");
  }

  const userId = record.ownerKey.startsWith("user:")
    ? record.ownerKey.slice("user:".length)
    : null;
  const order = await prisma.$transaction(
    async (tx) => {
      const duplicate = await tx.order.findUnique({
        where: { stripeCheckoutSessionId },
        select: { id: true },
      });
      if (duplicate) {
        return { ...duplicate, created: false };
      }

      for (const item of snapshot.items) {
        const stockUpdate = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });
        if (stockUpdate.count !== 1) {
          throw new Error("INSUFFICIENT_STOCK");
        }
      }

      const created = await tx.order.create({
        data: {
          userId,
          customerEmail: emailInput.customerEmail,
          stripeCheckoutSessionId,
          idempotencyKey: `stripe:${stripeCheckoutSessionId}`,
          status: "CONFIRMED",
          currency: emailInput.currency,
          subtotalMinor: emailInput.subtotalMinor,
          shippingMinor: emailInput.shippingMinor,
          taxMinor: emailInput.taxMinor,
          totalMinor: emailInput.totalMinor,
          itemCount: snapshot.items.reduce(
            (total, item) => total + item.quantity,
            0,
          ),
          shippingJson: {
            recipient: emailInput.customerName,
            ...emailInput.shippingAddress,
          },
          items: {
            create: snapshot.items.map((item) => ({
              variantId: item.variantId,
              sku: item.sku,
              productName: item.productName,
              variantName: item.variantName,
              priceMinor: item.priceMinor,
              quantity: item.quantity,
              lineTotal: item.priceMinor * item.quantity,
            })),
          },
        },
        select: { id: true },
      });

      for (const purchased of snapshot.items) {
        const cartItem = await tx.cartItem.findUnique({
          where: {
            cartId_variantId: {
              cartId: snapshot.cartId,
              variantId: purchased.variantId,
            },
          },
          select: { id: true, quantity: true },
        });
        if (!cartItem) {
          continue;
        }
        if (cartItem.quantity <= purchased.quantity) {
          await tx.cartItem.delete({ where: { id: cartItem.id } });
        } else {
          await tx.cartItem.update({
            where: { id: cartItem.id },
            data: {
              quantity: {
                decrement: purchased.quantity,
              },
            },
          });
        }
      }

      await tx.checkoutRecord.update({
        where: { id: record.id },
        data: { status: CheckoutRecordStatus.COMPLETED },
      });

      return { ...created, created: true };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );

  if (order.created) {
    try {
      await sendPaidOrderEmails({
        ...emailInput,
        orderId: order.id,
      });
    } catch {
      console.error("[checkout-email] delivery failed");
    }
  }

  return order.id;
}

export async function expireCheckout(
  stripeSessionId: string,
): Promise<void> {
  await prisma.checkoutRecord.updateMany({
    where: { stripeSessionId },
    data: { status: CheckoutRecordStatus.EXPIRED },
  });
}
