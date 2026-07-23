"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { showToast } from "@/components/ui/Toast";
import { adminGetOrder, adminUpdateOrder } from "@/lib/client/api";
import { formatPrice, formatDate, statusColor } from "@/lib/utils";
import type { AdminOrderDetail, OrderStatus } from "@/lib/client/types";

export default function AdminOrderDetailPage() {
  const { user, loading: authLoading } = useAuth();
  const params = useParams();
  const orderId = params.id as string;
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (user?.role === "admin" && orderId) {
      adminGetOrder(orderId)
        .then(setOrder)
        .catch(() => showToast("Order not found", "error"))
        .finally(() => setLoading(false));
    }
  }, [user, orderId]);

  if (authLoading || loading) return <PageLoading />;

  if (!user || user.role !== "admin") {
    return <EmptyState title="Access denied" description="Admin privileges required." />;
  }

  if (!order) {
    return <EmptyState title="Order not found" />;
  }

  const handleStatusUpdate = async (newStatus: OrderStatus) => {
    setUpdating(true);
    try {
      const updated = await adminUpdateOrder(orderId, newStatus);
      setOrder(updated);
      showToast(`Order status updated to ${newStatus}`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update", "error");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex gap-8">
        <Sidebar variant="admin" />
        <div className="flex-1">
          <Link href="/admin/orders" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            &larr; Back to Orders
          </Link>
          <div className="mt-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">Order #{order.id.slice(-8)}</h1>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusColor(order.status)}`}>
              {order.status}
            </span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              {/* Status Update */}
              <div className="rounded-lg border border-gray-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-gray-900">Update Status</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"] as OrderStatus[]).map((status) => (
                    <button
                      key={status}
                      onClick={() => handleStatusUpdate(status)}
                      disabled={updating || order.status === status}
                      className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                        order.status === status
                          ? "bg-indigo-100 text-indigo-700 cursor-default"
                          : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {/* Order Info */}
              <div className="rounded-lg border border-gray-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-gray-900">Order Details</h2>
                <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-gray-500">Customer</dt>
                    <dd className="font-medium text-gray-900">{order.user.name}</dd>
                    <dd className="text-gray-500">{order.user.email}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Date</dt>
                    <dd className="font-medium text-gray-900">{formatDate(order.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Subtotal</dt>
                    <dd className="font-medium text-gray-900">{formatPrice(order.subtotalMinor, order.currency)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Total</dt>
                    <dd className="font-semibold text-gray-900">{formatPrice(order.totalMinor, order.currency)}</dd>
                  </div>
                </dl>
                {order.note && (
                  <div className="mt-4 rounded-md bg-gray-50 p-3">
                    <p className="text-sm text-gray-600"><strong>Note:</strong> {order.note}</p>
                  </div>
                )}
              </div>

              {/* Items */}
              <div className="rounded-lg border border-gray-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-gray-900">Items</h2>
                <div className="mt-4 divide-y divide-gray-200">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between py-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{item.productName}</p>
                        <p className="text-xs text-gray-500">{item.variantName} &middot; Qty: {item.quantity}</p>
                        <p className="text-xs text-gray-400">SKU: {item.sku}</p>
                      </div>
                      <p className="text-sm font-medium text-gray-900">{formatPrice(item.lineTotal, order.currency)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Shipping Address */}
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-gray-900">Shipping Address</h2>
              <div className="mt-4 text-sm text-gray-600">
                <p className="font-medium text-gray-900">{order.shippingAddress.recipient}</p>
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                <p>{order.shippingAddress.city}, {order.shippingAddress.region} {order.shippingAddress.postalCode}</p>
                <p>{order.shippingAddress.countryCode}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
