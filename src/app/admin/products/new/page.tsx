"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { showToast } from "@/components/ui/Toast";
import { ProductForm } from "@/components/admin/ProductForm";
import { adminCreateProduct } from "@/lib/client/api";
import type { AdminProductInput } from "@/lib/client/types";

export default function AdminNewProductPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  if (authLoading) return <PageLoading />;

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState title="Access denied" description="You need admin privileges to view this page." />
      </div>
    );
  }

  const handleCreate = async (data: AdminProductInput) => {
    const product = await adminCreateProduct(data);
    showToast("Product created", "success");
    router.push(`/admin/products/${product.id}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex gap-8">
        <Sidebar variant="admin" />
        <div className="flex-1">
          <Link href="/admin/products" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            &larr; Back to Products
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-gray-900">New Product</h1>
          <div className="mt-6">
            <ProductForm
              submitLabel="Create Product"
              onSubmit={handleCreate}
              onCancel={() => router.push("/admin/products")}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
