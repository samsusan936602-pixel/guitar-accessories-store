"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { showToast } from "@/components/ui/Toast";
import { ProductForm } from "@/components/admin/ProductForm";
import { adminGetProduct, adminUpdateProduct, adminDeleteProduct } from "@/lib/client/api";
import { formatPrice } from "@/lib/utils";
import type { AdminProduct, AdminProductInput } from "@/lib/client/types";

export default function AdminProductDetailPage() {
  const { user, loading: authLoading } = useAuth();
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (user?.role === "admin" && productId) {
      adminGetProduct(productId)
        .then(setProduct)
        .catch(() => showToast("Product not found", "error"))
        .finally(() => setLoading(false));
    }
  }, [user, productId]);

  if (authLoading || loading) return <PageLoading />;

  if (!user || user.role !== "admin") {
    return <EmptyState title="Access denied" description="Admin privileges required." />;
  }

  if (!product) {
    return <EmptyState title="Product not found" />;
  }

  const handleDelete = async () => {
    if (!confirm("Delete this product permanently?")) return;
    try {
      await adminDeleteProduct(productId);
      showToast("Product deleted", "success");
      router.push("/admin/products");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete", "error");
    }
  };

  const handleUpdate = async (data: AdminProductInput) => {
    const updated = await adminUpdateProduct(productId, data);
    setProduct(updated);
    setEditing(false);
    showToast("Product updated", "success");
  };

  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex gap-8">
        <Sidebar variant="admin" />
        <div className="flex-1">
          <Link href="/admin/products" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            &larr; Back to Products
          </Link>
          <div className="mt-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
            <div className="flex gap-2">
              {!editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Edit
                </button>
              )}
              <Link
                href={`/products/${product.slug}`}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                View Live
              </Link>
              <button
                onClick={handleDelete}
                className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>

          {editing ? (
            <div className="mt-6">
              <ProductForm
                initial={product}
                submitLabel="Save Changes"
                onSubmit={handleUpdate}
                onCancel={() => setEditing(false)}
              />
            </div>
          ) : (
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="rounded-lg border border-gray-200 bg-white p-6">
                  <h2 className="text-lg font-semibold text-gray-900">Details</h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-gray-500">Slug</dt>
                      <dd className="font-medium text-gray-900">{product.slug}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500">Category</dt>
                      <dd className="font-medium text-gray-900">{product.categoryName}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500">Brand</dt>
                      <dd className="font-medium text-gray-900">{product.brand || "N/A"}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500">Total Stock</dt>
                      <dd className="font-medium text-gray-900">{totalStock}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500">Created</dt>
                      <dd className="font-medium text-gray-900">{new Date(product.createdAt).toLocaleDateString()}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500">Updated</dt>
                      <dd className="font-medium text-gray-900">{new Date(product.updatedAt).toLocaleDateString()}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-lg border border-gray-200 bg-white p-6">
                  <h2 className="text-lg font-semibold text-gray-900">Description</h2>
                  <p className="mt-2 text-sm text-gray-600 leading-relaxed">{product.description}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-gray-200 bg-white p-6">
                  <h2 className="text-lg font-semibold text-gray-900">Variants</h2>
                  <div className="mt-4 space-y-3">
                    {product.variants.map((variant) => (
                      <div key={variant.id} className="flex items-center justify-between rounded-md border border-gray-100 p-3">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{variant.name}</p>
                          <p className="text-xs text-gray-500">SKU: {variant.sku}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-gray-900">{formatPrice(variant.priceMinor, variant.currency)}</p>
                          <p className="text-xs text-gray-500">{variant.stock} in stock</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-white p-6">
                  <h2 className="text-lg font-semibold text-gray-900">Image</h2>
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="mt-4 h-48 w-full rounded-md object-cover"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
