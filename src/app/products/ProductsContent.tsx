"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ProductGrid } from "@/components/product/ProductGrid";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { listProducts, listCategories } from "@/lib/client/api";
import type { Product, Category, ProductSort } from "@/lib/client/types";

const PAGE_LIMIT = 20;

function centsToDollarInput(cents: string | null): string {
  if (!cents) return "";
  const amount = Number(cents);
  if (!Number.isFinite(amount) || amount < 0) return "";
  return (amount / 100).toString();
}

function dollarInputToCents(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0) return undefined;
  return Math.round(amount * 100);
}

export function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const category = searchParams.get("category") ?? undefined;
  const q = searchParams.get("q") ?? undefined;
  const sort = (searchParams.get("sort") as ProductSort) ?? "newest";
  const minPriceParam = searchParams.get("minPrice");
  const maxPriceParam = searchParams.get("maxPrice");

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const filterRegionRef = useRef<HTMLElement>(null);

  const [minPriceInput, setMinPriceInput] = useState(() =>
    centsToDollarInput(minPriceParam),
  );
  const [maxPriceInput, setMaxPriceInput] = useState(() =>
    centsToDollarInput(maxPriceParam),
  );

  const fetchSeq = useRef(0);
  const minPrice = minPriceParam ? Number(minPriceParam) : undefined;
  const maxPrice = maxPriceParam ? Number(maxPriceParam) : undefined;

  useEffect(() => {
    setMinPriceInput(centsToDollarInput(minPriceParam));
    setMaxPriceInput(centsToDollarInput(maxPriceParam));
  }, [minPriceParam, maxPriceParam]);

  useEffect(() => {
    listCategories()
      .then((response) => setCategories(response.items))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!filtersOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setFiltersOpen(false);
      requestAnimationFrame(() => filterButtonRef.current?.focus());
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !filterRegionRef.current?.contains(event.target)
      ) {
        setFiltersOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [filtersOpen]);

  const fetchFirstPage = useCallback(async () => {
    const seq = ++fetchSeq.current;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    try {
      const response = await listProducts({
        limit: PAGE_LIMIT,
        category,
        q,
        sort,
        minPrice: Number.isFinite(minPrice as number) ? minPrice : undefined,
        maxPrice: Number.isFinite(maxPrice as number) ? maxPrice : undefined,
      });
      if (seq !== fetchSeq.current) return;
      setProducts(response.items);
      setTotal(response.total);
      setNextCursor(response.nextCursor);
    } catch (caught) {
      if (seq !== fetchSeq.current) return;
      setProducts([]);
      setTotal(0);
      setNextCursor(null);
      setError(caught instanceof Error ? caught.message : "Failed to load products");
    } finally {
      if (seq === fetchSeq.current) setLoading(false);
    }
  }, [category, q, sort, minPrice, maxPrice]);

  useEffect(() => {
    fetchFirstPage();
  }, [fetchFirstPage]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    const seq = fetchSeq.current;
    setLoadingMore(true);
    try {
      const response = await listProducts({
        cursor: nextCursor,
        limit: PAGE_LIMIT,
        category,
        q,
        sort,
        minPrice: Number.isFinite(minPrice as number) ? minPrice : undefined,
        maxPrice: Number.isFinite(maxPrice as number) ? maxPrice : undefined,
      });
      if (seq !== fetchSeq.current) return;
      setProducts((current) => [...current, ...response.items]);
      setTotal(response.total);
      setNextCursor(response.nextCursor);
    } catch {
      // Keep already-loaded items so the user can retry Load More.
    } finally {
      if (seq === fetchSeq.current) setLoadingMore(false);
    }
  };

  const updateParams = (updates: Record<string, string | undefined>) => {
    const nextParams = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) nextParams.set(key, value);
      else nextParams.delete(key);
    }
    router.push(`/products?${nextParams.toString()}`);
  };

  const applyPriceFilter = (event: React.FormEvent) => {
    event.preventDefault();
    const minCents = dollarInputToCents(minPriceInput);
    const maxCents = dollarInputToCents(maxPriceInput);
    updateParams({
      minPrice: minCents !== undefined ? String(minCents) : undefined,
      maxPrice: maxCents !== undefined ? String(maxCents) : undefined,
    });
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--terracotta)]">
          Shop accessories
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-none text-[var(--forest)] sm:text-5xl">
          Everyday gear
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--forest-soft)]">
          Thoughtful essentials for practice, rehearsal, care, and the music
          you make every day.
        </p>
        <p
          className="mt-3 text-sm font-medium text-[var(--forest-soft)]"
          aria-live="polite"
        >
          {loading ? "Finding gear…" : `${total} result${total === 1 ? "" : "s"}`}
        </p>
      </div>

      <section
        ref={filterRegionRef}
        aria-label="Product filters"
        className="mt-8 rounded-lg border border-[var(--line)] bg-[var(--paper-strong)] p-4 sm:p-5"
      >
        <button
          ref={filterButtonRef}
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="product-filter-controls"
          onClick={() => setFiltersOpen((open) => !open)}
          className="flex min-h-11 w-full items-center justify-between text-sm font-semibold text-[var(--forest)] sm:hidden"
        >
          Filters
          <span aria-hidden="true">{filtersOpen ? "−" : "+"}</span>
        </button>

        <div
          id="product-filter-controls"
          className={`${filtersOpen ? "mt-4 grid" : "hidden"} gap-5 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium text-[var(--forest)]">
              Category
              <select
                value={category ?? ""}
                onChange={(event) =>
                  updateParams({ category: event.target.value || undefined })
                }
                className="min-h-11 rounded-md border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
                aria-label="Filter by category"
              >
                <option value="">All Categories</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2 text-sm font-medium text-[var(--forest)]">
              Sort
              <select
                value={sort}
                onChange={(event) =>
                  updateParams({ sort: event.target.value || undefined })
                }
                className="min-h-11 rounded-md border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
                aria-label="Sort products"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </label>
          </div>

          <form onSubmit={applyPriceFilter} className="grid gap-2">
            <span className="text-sm font-medium text-[var(--forest)]">Price ($)</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="min-price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="Min"
                value={minPriceInput}
                onChange={(event) => setMinPriceInput(event.target.value)}
                className="min-h-11 w-24 rounded-md border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
                aria-label="Minimum price in dollars"
              />
              <span className="text-[var(--muted)]" aria-hidden="true">–</span>
              <input
                id="max-price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="Max"
                value={maxPriceInput}
                onChange={(event) => setMaxPriceInput(event.target.value)}
                className="min-h-11 w-24 rounded-md border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
                aria-label="Maximum price in dollars"
              />
              <button
                type="submit"
                className="min-h-11 rounded-md bg-[var(--forest)] px-4 py-2 text-sm font-semibold text-[var(--paper)] transition-colors hover:bg-[var(--forest-soft)]"
              >
                Apply
              </button>
              {(minPriceParam || maxPriceParam) && (
                <button
                  type="button"
                  onClick={() =>
                    updateParams({ minPrice: undefined, maxPrice: undefined })
                  }
                  className="min-h-11 px-2 text-sm font-semibold text-[var(--terracotta)] underline-offset-4 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </form>
        </div>
      </section>

      {q && (
        <p className="mt-5 text-sm text-[var(--forest-soft)]">
          Search results for &quot;
          <span className="font-semibold text-[var(--ink)]">{q}</span>&quot;
        </p>
      )}

      <div className="mt-10">
        {loading ? (
          <PageLoading />
        ) : error ? (
          <EmptyState
            title="Something went wrong"
            description={error}
            action={{ label: "Try Again", onClick: fetchFirstPage }}
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="No products found"
            description="Try adjusting your search or filter criteria."
            action={{ label: "Clear Filters", href: "/products" }}
          />
        ) : (
          <>
            <ProductGrid products={products} />
            <div className="mt-12 flex justify-center">
              {nextCursor ? (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="min-h-11 rounded-md border border-[var(--forest)] bg-transparent px-5 py-2 text-sm font-semibold text-[var(--forest)] transition-colors hover:bg-[var(--paper-strong)] disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:text-[var(--muted)]"
                >
                  {loadingMore ? "Loading..." : "Load More"}
                </button>
              ) : (
                <p className="text-sm text-[var(--forest-soft)]">
                  Showing {products.length} of {total} result
                  {total === 1 ? "" : "s"}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
