import { prisma } from "@/lib/server/prisma";
import { Prisma, ProductStatus, OrderStatus } from "@/generated/prisma";
import { toRoleDto } from "./user.mapper";
import { toProductDto } from "./product.mapper";

const adminProductSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  categorySlug: true,
  categoryName: true,
  imageUrl: true,
  images: true,
  brand: true,
  createdAt: true,
  updatedAt: true,
  variants: {
    select: {
      id: true,
      sku: true,
      name: true,
      priceMinor: true,
      currency: true,
      stock: true,
    },
  },
} satisfies Prisma.ProductSelect;

export interface AdminProductListParams {
  cursor?: string;
  limit: number;
  q?: string;
}

export async function adminListProducts(params: AdminProductListParams) {
  const where: Prisma.ProductWhereInput = {};
  if (params.q) {
    where.OR = [
      { name: { contains: params.q, mode: "insensitive" } },
      { slug: { contains: params.q, mode: "insensitive" } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: adminProductSelect,
      orderBy: { createdAt: "desc" },
      take: params.limit + 1,
      ...(params.cursor && {
        cursor: { id: params.cursor },
        skip: 1,
      }),
    }),
    prisma.product.count({ where }),
  ]);

  const hasMore = items.length > params.limit;
  const data = hasMore ? items.slice(0, params.limit) : items;
  const nextCursor = hasMore ? data[data.length - 1].id : null;

  return { items: data.map(toProductDto), nextCursor, total };
}

export interface AdminProductInput {
  name: string;
  slug: string;
  description: string;
  categorySlug: string;
  imageUrl: string;
  images?: string[];
  brand?: string;
  variants: {
    id?: string;
    sku: string;
    name: string;
    priceMinor: number;
    stock: number;
  }[];
}

export async function adminCreateProduct(input: AdminProductInput) {
  const category = await prisma.category.findUnique({
    where: { slug: input.categorySlug },
  });
  if (!category) throw new Error("CATEGORY_NOT_FOUND");

  const existing = await prisma.product.findUnique({
    where: { slug: input.slug },
  });
  if (existing) throw new Error("SLUG_EXISTS");

  const product = await prisma.product.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description,
      categorySlug: input.categorySlug,
      categoryName: category.name,
      imageUrl: input.imageUrl,
      images: input.images || [],
      brand: input.brand,
      status: "ACTIVE",
      variants: {
        create: input.variants.map((v) => ({
          sku: v.sku,
          name: v.name,
          priceMinor: v.priceMinor,
          currency: "USD",
          stock: v.stock,
        })),
      },
    },
    select: adminProductSelect,
  });

  return toProductDto(product);
}

export async function adminGetProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: adminProductSelect,
  });
  if (!product) throw new Error("NOT_FOUND");
  return toProductDto(product);
}

export async function adminUpdateProduct(
  productId: string,
  input: AdminProductInput,
) {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
  });
  if (!existing) throw new Error("NOT_FOUND");

  if (input.slug !== existing.slug) {
    const slugExists = await prisma.product.findUnique({
      where: { slug: input.slug },
    });
    if (slugExists) throw new Error("SLUG_EXISTS");
  }

  const category = await prisma.category.findUnique({
    where: { slug: input.categorySlug },
  });
  if (!category) throw new Error("CATEGORY_NOT_FOUND");

  const product = await prisma.$transaction(async (tx) => {
    await tx.productVariant.deleteMany({
      where: { productId },
    });

    return tx.product.update({
      where: { id: productId },
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        categorySlug: input.categorySlug,
        categoryName: category.name,
        imageUrl: input.imageUrl,
        images: input.images || [],
        brand: input.brand,
        variants: {
          create: input.variants.map((v) => ({
            sku: v.sku,
            name: v.name,
            priceMinor: v.priceMinor,
            currency: "USD",
            stock: v.stock,
          })),
        },
      },
      select: adminProductSelect,
    });
  });

  return toProductDto(product);
}

export async function adminDeleteProduct(productId: string) {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
  });
  if (!existing) throw new Error("NOT_FOUND");

  await prisma.product.delete({ where: { id: productId } });
}

export interface AdminOrderListParams {
  cursor?: string;
  limit: number;
  status?: OrderStatus;
  q?: string;
}

export async function adminListOrders(params: AdminOrderListParams) {
  const where: Prisma.OrderWhereInput = {};
  if (params.status) {
    where.status = params.status;
  }
  if (params.q) {
    where.OR = [
      { id: { contains: params.q, mode: "insensitive" } },
      {
        customerEmail: {
          contains: params.q,
          mode: "insensitive",
        },
      },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        status: true,
        currency: true,
        subtotalMinor: true,
        totalMinor: true,
        itemCount: true,
        createdAt: true,
        customerEmail: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: params.limit + 1,
      ...(params.cursor && {
        cursor: { id: params.cursor },
        skip: 1,
      }),
    }),
    prisma.order.count({ where }),
  ]);

  const hasMore = items.length > params.limit;
  const data = hasMore ? items.slice(0, params.limit) : items;
  const nextCursor = hasMore ? data[data.length - 1].id : null;

  return {
    items: data.map(({ customerEmail, user, ...order }) => ({
      ...order,
      user: user ?? {
        id: "",
        email: customerEmail,
        name: "Guest",
      },
    })),
    nextCursor,
    total,
  };
}

export async function adminGetOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      currency: true,
      subtotalMinor: true,
      totalMinor: true,
      itemCount: true,
      createdAt: true,
      note: true,
      customerEmail: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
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
    user: order.user ?? {
      id: "",
      email: order.customerEmail,
      name: "Guest",
    },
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

export async function adminUpdateOrder(
  orderId: string,
  status: OrderStatus,
) {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
  });
  if (!existing) throw new Error("NOT_FOUND");

  const order = await prisma.order.update({
    where: { id: orderId },
    data: { status },
    select: {
      id: true,
      status: true,
      currency: true,
      subtotalMinor: true,
      totalMinor: true,
      itemCount: true,
      createdAt: true,
      customerEmail: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  const { customerEmail, user, ...data } = order;
  return {
    ...data,
    user: user ?? {
      id: "",
      email: customerEmail,
      name: "Guest",
    },
  };
}

export interface AdminUserListParams {
  cursor?: string;
  limit: number;
  q?: string;
}

export async function adminListUsers(params: AdminUserListParams) {
  const where: Prisma.UserWhereInput = {};
  if (params.q) {
    where.OR = [
      { name: { contains: params.q, mode: "insensitive" } },
      { email: { contains: params.q, mode: "insensitive" } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        _count: {
          select: { orders: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: params.limit + 1,
      ...(params.cursor && {
        cursor: { id: params.cursor },
        skip: 1,
      }),
    }),
    prisma.user.count({ where }),
  ]);

  const hasMore = items.length > params.limit;
  const data = hasMore ? items.slice(0, params.limit) : items;
  const nextCursor = hasMore ? data[data.length - 1].id : null;

  return {
    items: data.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: toRoleDto(u.role),
      orderCount: u._count.orders,
      createdAt: u.createdAt,
    })),
    nextCursor,
    total,
  };
}
