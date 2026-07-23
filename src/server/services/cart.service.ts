import { prisma } from "@/lib/server/prisma";
import { Prisma } from "@/generated/prisma";

export interface AddCartItemInput {
  variantId: string;
  quantity: number;
}

export interface UpdateCartItemInput {
  quantity: number;
}

const cartItemSelect = {
  id: true,
  variantId: true,
  quantity: true,
  variant: {
    select: {
      id: true,
      sku: true,
      name: true,
      priceMinor: true,
      currency: true,
      stock: true,
      product: {
        select: {
          name: true,
          imageUrl: true,
        },
      },
    },
  },
} satisfies Prisma.CartItemSelect;

async function getOrCreateCart(userId: string) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
    });
  }

  return cart;
}

function formatCartItem(item: Awaited<ReturnType<typeof getCartItems>>[number]) {
  const lineTotal = item.variant.priceMinor * item.quantity;
  return {
    id: item.id,
    variantId: item.variantId,
    productName: item.variant.product.name,
    variantName: item.variant.name,
    sku: item.variant.sku,
    priceMinor: item.variant.priceMinor,
    currency: item.variant.currency,
    quantity: item.quantity,
    lineTotal,
    available: item.variant.stock >= item.quantity,
    imageUrl: item.variant.product.imageUrl,
  };
}

async function getCartItems(userId: string) {
  const cart = await getOrCreateCart(userId);
  return prisma.cartItem.findMany({
    where: { cartId: cart.id },
    select: cartItemSelect,
    orderBy: { createdAt: "asc" },
  });
}

export async function getCart(userId: string) {
  const items = await getCartItems(userId);
  const formattedItems = items.map(formatCartItem);
  const subtotalMinor = formattedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const itemCount = formattedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    items: formattedItems,
    subtotalMinor,
    currency: "USD",
    itemCount,
  };
}

export async function addCartItem(userId: string, input: AddCartItemInput) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    select: { stock: true, currency: true },
  });
  if (!variant) throw new Error("VARIANT_NOT_FOUND");

  const cart = await getOrCreateCart(userId);

  const existingItem = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId: input.variantId } },
  });

  if (existingItem) {
    const newQty = existingItem.quantity + input.quantity;
    if (newQty > variant.stock) throw new Error("INSUFFICIENT_STOCK");
    if (newQty > 99) throw new Error("QUANTITY_EXCEEDS_LIMIT");

    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQty },
    });
  } else {
    if (input.quantity > variant.stock) throw new Error("INSUFFICIENT_STOCK");
    if (input.quantity > 99) throw new Error("QUANTITY_EXCEEDS_LIMIT");

    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        variantId: input.variantId,
        quantity: input.quantity,
      },
    });
  }

  return getCart(userId);
}

export async function updateCartItem(
  userId: string,
  itemId: string,
  input: UpdateCartItemInput,
) {
  const cart = await getOrCreateCart(userId);

  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
    select: { id: true, variantId: true },
  });
  if (!item) throw new Error("NOT_FOUND");

  const variant = await prisma.productVariant.findUnique({
    where: { id: item.variantId },
    select: { stock: true },
  });
  if (!variant) throw new Error("VARIANT_NOT_FOUND");

  if (input.quantity > variant.stock) throw new Error("INSUFFICIENT_STOCK");
  if (input.quantity > 99) throw new Error("QUANTITY_EXCEEDS_LIMIT");

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity: input.quantity },
  });

  return getCart(userId);
}

export async function removeCartItem(userId: string, itemId: string) {
  const cart = await getOrCreateCart(userId);

  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
  });
  if (!item) throw new Error("NOT_FOUND");

  await prisma.cartItem.delete({ where: { id: item.id } });

  return getCart(userId);
}

export async function clearCart(userId: string) {
  const cart = await getOrCreateCart(userId);

  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id },
  });

  return getCart(userId);
}
