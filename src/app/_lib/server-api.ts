import { cache } from "react";
import type { Product, Category } from "@/lib/client/types";

/**
 * Server-side helpers for fetching from our own API routes (frozen contract v1).
 * All calls are no-store: pages using these must be dynamically rendered.
 */

function getBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured;
  return `http://127.0.0.1:${process.env.PORT ?? 3000}`;
}

interface ServerGetResult<T> {
  status: number; // 0 = network/parse failure
  data: T | null;
}

async function serverGet<T>(path: string): Promise<ServerGetResult<T>> {
  try {
    const res = await fetch(`${getBaseUrl()}${path}`, { cache: "no-store" });
    const body = (await res.json().catch(() => null)) as
      | { ok: true; data: T }
      | { ok: false; error: { message: string } }
      | null;
    if (!res.ok || !body || body.ok !== true) {
      return { status: res.status, data: null };
    }
    return { status: res.status, data: body.data };
  } catch {
    return { status: 0, data: null };
  }
}

/** Defensive: ensure `available` is present even if the API omits it. */
function normalizeProduct(p: Product): Product {
  return {
    ...p,
    variants: (p.variants ?? []).map((v) => ({
      ...v,
      available: typeof v.available === "boolean" ? v.available : (v.stock ?? 0) > 0,
    })),
  };
}

/** Featured products for the homepage. Returns null on error. */
export const fetchFeaturedProducts = cache(async (limit = 8): Promise<Product[] | null> => {
  const res = await serverGet<{ items: Product[] }>(`/api/products?limit=${limit}`);
  if (!res.data) return null;
  return res.data.items.map(normalizeProduct);
});

/** Category list. Returns null on error. */
export const fetchCategories = cache(async (): Promise<Category[] | null> => {
  const res = await serverGet<{ items: Category[] }>("/api/categories");
  if (!res.data) return null;
  return res.data.items;
});

export interface ProductFetchResult {
  product: Product | null;
  notFound: boolean;
}

/** Single product by slug. Distinguishes 404 from other failures. */
export const fetchProductBySlug = cache(async (slug: string): Promise<ProductFetchResult> => {
  const res = await serverGet<Product>(`/api/products/${encodeURIComponent(slug)}`);
  if (res.data) return { product: normalizeProduct(res.data), notFound: false };
  return { product: null, notFound: res.status === 404 };
});
