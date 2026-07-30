"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/contexts/CartContext";
import { CartItem } from "@/components/cart/CartItem";
import { CartSummary } from "@/components/cart/CartSummary";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/LoadingSpinner";

export default function CartPage() {
  const { cart, loading, error, fetchCart } = useCart();
  const [ready, setReady] = useState(false);

  const loadCart = useCallback(async () => {
    setReady(false);
    await fetchCart();
    setReady(true);
  }, [fetchCart]);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  if (!ready || loading) return <PageLoading />;

  if (error) {
    return (
      <EmptyState
        title="Unable to load your cart"
        description="Please check your connection and try again."
        action={{ label: "Try Again", onClick: () => void loadCart() }}
      />
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Start adding some products to your cart."
        action={{ label: "Browse Products", href: "/products" }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900">Shopping Cart</h1>
      <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-8">
          {cart.items.map((item) => (
            <CartItem key={item.id} item={item} />
          ))}
          <div className="mt-4">
            <Link href="/products" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
              &larr; Continue Shopping
            </Link>
          </div>
        </div>
        <div className="mt-8 lg:col-span-4 lg:mt-0">
          <CartSummary cart={cart} />
        </div>
      </div>
    </div>
  );
}
