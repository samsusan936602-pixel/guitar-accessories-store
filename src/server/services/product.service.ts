import { prisma } from "@/lib/server/prisma";
import { Prisma } from "@/generated/prisma";
import { toProductDto } from "./product.mapper";

export interface ProductListParams {
  cursor?: string;
  limit: number;
  category?: string;
  q?: string;
  sort?: string;
  minPrice?: number;
  maxPrice?: number;
}

const productSelect = {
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildSortClause(sort?: string): any {
  switch (sort) {
    case "price_asc":
      return { variants: { priceMinor: "asc" } };
    case "price_desc":
      return { variants: { priceMinor: "desc" } };
    case "name_asc":
      return { name: "asc" };
    case "newest":
    default:
      return { createdAt: "desc" };
  }
}

function buildWhereClause(params: ProductListParams): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    deletedAt: null,
  };

  if (params.category) {
    where.categorySlug = params.category;
  }

  if (params.q) {
    where.OR = [
      { name: { contains: params.q, mode: "insensitive" } },
      { description: { contains: params.q, mode: "insensitive" } },
      { brand: { contains: params.q, mode: "insensitive" } },
    ];
  }

  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    where.variants = {
      some: {
        priceMinor: {
          ...(params.minPrice !== undefined && { gte: params.minPrice }),
          ...(params.maxPrice !== undefined && { lte: params.maxPrice }),
        },
      },
    };
  }

  return where;
}

export async function listProducts(params: ProductListParams) {
  const where = buildWhereClause(params);
  const orderBy = buildSortClause(params.sort);

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: productSelect,
      orderBy,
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

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: { slug, deletedAt: null },
    select: productSelect,
  });
  if (!product) throw new Error("NOT_FOUND");
  return toProductDto(product);
}

export async function listCategories() {
  const categories = await prisma.category.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      _count: {
        select: {
          products: {
            where: { status: "ACTIVE", deletedAt: null },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    productCount: c._count.products,
  }));
}
