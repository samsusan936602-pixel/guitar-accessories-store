"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { listOrders } from "@/lib/client/api";
import { formatPrice, formatDate, statusColor } from "@/lib/utils";
import type { Order } from "@/lib/client/types";

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | undefined>();

  const fetchOrders = async (c?: string) => {
    setLoading(true);
    try {
      const res = await listOrders(c);
      setOrders(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchOrders();
  }, [user]);

  if (authLoading) return <PageLoading />;

  if (!user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="text-gray-600">Please sign in to view your orders.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>

          {loading ? (
            <PageLoading />
          ) : orders.length === 0 ? (
            <EmptyState
              title="No orders yet"
              description="Start shopping to see your orders here."
              action={{ label: "Browse Products", href: "/products" }}
            />
          ) : (
            <div className="mt-6 space-y-4">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/account/orders/${order.id}`}
                  className="block rounded-lg border border-gray-200 bg-white p-4 hover:border-indigo-300 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">Order #{order.id.slice(-8)}</p>
                      <p className="mt-1 text-sm text-gray-500">{formatDate(order.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor(order.status)}`}>
                        {order.status}
                      </span>
                      <p className="mt-1 text-sm font-semibold text-gray-900">{formatPrice(order.totalMinor, order.currency)}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-gray-500">{order.itemCount} item{order.itemCount !== 1 ? "s" : ""}</p>
                </Link>
              ))}
              <Pagination
                total={total}
                limit={20}
                currentCursor={cursor}
                onLoadMore={(c) => { setCursor(c); fetchOrders(c); }}
                loading={loading}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
