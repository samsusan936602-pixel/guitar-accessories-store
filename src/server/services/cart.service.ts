import { prisma } from "@/lib/server/prisma";
import { Prisma } from "@/generated/prisma";
import type { CartOwner } from "@/lib/server/cart-owner";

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

function ownerWhere(owner: CartOwner): Prisma.CartWhereUniqueInput {
  return owner.kind === "user"
    ? { userId: owner.userId }
    : { guestTokenHash: owner.guestTokenHash };
}

function ownerData(owner: CartOwner): Prisma.CartUncheckedCreateInput {
  return owner.kind === "user"
    ? { userId: owner.userId }
    : { guestTokenHash: owner.guestTokenHash };
}

export async function getOrCreateCart(owner: CartOwner) {
  return prisma.cart.upsert({
    where: ownerWhere(owner),
    update: {},
    create: ownerData(owner),
  });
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

async function getCartItems(owner: CartOwner) {
  const cart = await getOrCreateCart(owner);
  return prisma.cartItem.findMany({
    where: { cartId: cart.id },
    select: cartItemSelect,
    orderBy: { createdAt: "asc" },
  });
}

export async function getCart(owner: CartOwner) {
  const items = await getCartItems(owner);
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

export async function addCartItem(owner: CartOwner, input: AddCartItemInput) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    select: { stock: true, currency: true },
  });
  if (!variant) throw new Error("VARIANT_NOT_FOUND");

  const cart = await getOrCreateCart(owner);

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

  return getCart(owner);
}

export async function updateCartItem(
  owner: CartOwner,
  itemId: string,
  input: UpdateCartItemInput,
) {
  const cart = await getOrCreateCart(owner);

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

  return getCart(owner);
}

export async function removeCartItem(owner: CartOwner, itemId: string) {
  const cart = await getOrCreateCart(owner);

  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
  });
  if (!item) throw new Error("NOT_FOUND");

  await prisma.cartItem.delete({ where: { id: item.id } });

  return getCart(owner);
}

export async function clearCart(owner: CartOwner) {
  const cart = await getOrCreateCart(owner);

  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id },
  });

  return getCart(owner);
}
