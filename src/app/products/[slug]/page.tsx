import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ProductDetail } from "@/components/product/ProductDetail";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchProductBySlug } from "@/app/_lib/server-api";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await fetchProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: {
      title: product.name,
      description: product.description.slice(0, 160),
      images: [{ url: product.imageUrl, width: 600, height: 400 }],
      type: "website",
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const result = await fetchProductBySlug(slug);

  if (result.notFound) notFound();

  if (!result.product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState
          title="Something went wrong"
          description="We couldn't load this product. Please try again later."
          action={{ label: "Back to Products", href: "/products" }}
        />
      </div>
    );
  }

  const product = result.product;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.imageUrl,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    offers: product.variants.map((v) => ({
      "@type": "Offer",
      price: (v.priceMinor / 100).toFixed(2),
      priceCurrency: v.currency,
      availability: v.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      sku: v.sku,
    })),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "/" },
      { "@type": "ListItem", position: 2, name: "Products", item: "/products" },
      { "@type": "ListItem", position: 3, name: product.name, item: `/products/${product.slug}` },
    ],
  };
  const productJsonLd = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  const breadcrumbJsonLd = JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c");

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLd }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }} />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--forest-soft)]">
        <Link href="/" className="rounded-sm hover:text-[var(--terracotta)]">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/products" className="rounded-sm hover:text-[var(--terracotta)]">Products</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/products?category=${product.categorySlug}`} className="rounded-sm hover:text-[var(--terracotta)]">
          {product.categoryName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--forest)]" aria-current="page">{product.name}</span>
      </nav>

      <ProductDetail product={product} />
    </main>
  );
}
