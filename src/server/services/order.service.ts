import { prisma } from "@/lib/server/prisma";
import { Prisma } from "@/generated/prisma";

export interface CreateOrderInput {
  shippingAddressId: string;
  note?: string;
}

export interface OrderListParams {
  cursor?: string;
  limit: number;
}

const orderSelect = {
  id: true,
  status: true,
  currency: true,
  subtotalMinor: true,
  totalMinor: true,
  itemCount: true,
  createdAt: true,
} satisfies Prisma.OrderSelect;

export async function createOrder(
  userId: string,
  input: CreateOrderInput,
  idempotencyKey: string,
) {
  const existingOrder = await prisma.order.findUnique({
    where: { idempotencyKey },
    select: orderSelect,
  });
  if (existingOrder) {
    return existingOrder;
  }

  const address = await prisma.address.findFirst({
    where: { id: input.shippingAddressId, userId },
    include: {
      user: {
        select: { email: true },
      },
    },
  });
  if (!address) throw new Error("ADDRESS_NOT_FOUND");

  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          variant: {
            select: {
              id: true,
              sku: true,
              name: true,
              priceMinor: true,
              currency: true,
              stock: true,
              product: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new Error("CART_EMPTY");
  }

  const subtotalMinor = cart.items.reduce(
    (sum, item) => sum + item.variant.priceMinor * item.quantity,
    0,
  );
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  const order = await prisma.$transaction(async (tx) => {
    // Stock check + deduction happen atomically inside the transaction via
    // conditional updates (stock >= quantity), preventing concurrent
    // oversell. If any deduction fails, the whole transaction rolls back.
    for (const item of cart.items) {
      const result = await tx.productVariant.updateMany({
        where: {
          id: item.variantId,
          stock: { gte: item.quantity },
        },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count === 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }
    }

    const newOrder = await tx.order.create({
      data: {
        userId,
        customerEmail: address.user.email,
        idempotencyKey,
        currency: "USD",
        subtotalMinor,
        totalMinor: subtotalMinor,
        itemCount,
        note: input.note,
        shippingJson: {
          recipient: address.recipient,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          region: address.region,
          postalCode: address.postalCode,
          countryCode: address.countryCode,
        },
        items: {
          create: cart.items.map((item) => ({
            variantId: item.variantId,
            sku: item.variant.sku,
            productName: item.variant.product.name,
            variantName: item.variant.name,
            priceMinor: item.variant.priceMinor,
            quantity: item.quantity,
            lineTotal: item.variant.priceMinor * item.quantity,
          })),
        },
      },
      select: orderSelect,
    });

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return newOrder;
  });

  return order;
}

export async function listOrders(userId: string, params: OrderListParams) {
  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      select: orderSelect,
      orderBy: { createdAt: "desc" },
      take: params.limit + 1,
      ...(params.cursor && {
        cursor: { id: params.cursor },
        skip: 1,
      }),
    }),
    prisma.order.count({ where: { userId } }),
  ]);

  const hasMore = items.length > params.limit;
  const data = hasMore ? items.slice(0, params.limit) : items;
  const nextCursor = hasMore ? data[data.length - 1].id : null;

  return { items: data, nextCursor, total };
}

export async function getOrder(userId: string, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    select: {
      ...orderSelect,
      note: true,
      items: {
        select: {
          id: true,
          variantId: true,
          productName: true,
          variantName: true,
          sku: true,
          priceMinor: true,
          quantity: true,
          lineTotal: true,
        },
      },
      shippingJson: true,
    },
  });
  if (!order) throw new Error("NOT_FOUND");

  const shipping = order.shippingJson as Record<string, string>;

  return {
    ...order,
    shippingAddress: {
      id: "",
      label: null,
      recipient: shipping.recipient,
      line1: shipping.line1,
      line2: shipping.line2 || null,
      city: shipping.city,
      region: shipping.region || null,
      postalCode: shipping.postalCode,
      countryCode: shipping.countryCode,
      isDefault: false,
    },
  };
}
