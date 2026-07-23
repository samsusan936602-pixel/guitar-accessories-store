"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { getOrder } from "@/lib/client/api";
import { formatPrice, formatDate, statusColor } from "@/lib/utils";
import type { OrderDetail } from "@/lib/client/types";

export default function OrderDetailPage() {
  const { user, loading: authLoading } = useAuth();
  const params = useParams();
  const orderId = params.id as string;
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && orderId) {
      getOrder(orderId)
        .then(setOrder)
        .finally(() => setLoading(false));
    }
  }, [user, orderId]);

  if (authLoading || loading) return <PageLoading />;

  if (!user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="text-gray-600">Please sign in to view this order.</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="text-gray-600">Order not found.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1">
          <Link href="/account/orders" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            &larr; Back to Orders
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-gray-900">Order #{order.id.slice(-8)}</h1>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              {/* Status */}
              <div className="rounded-lg border border-gray-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">Order Details</h2>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-gray-500">Date</dt>
                    <dd className="font-medium text-gray-900">{formatDate(order.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Items</dt>
                    <dd className="font-medium text-gray-900">{order.itemCount}</dd>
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
