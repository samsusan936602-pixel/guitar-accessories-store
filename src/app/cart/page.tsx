"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { CartItem } from "@/components/cart/CartItem";
import { CartSummary } from "@/components/cart/CartSummary";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/LoadingSpinner";

export default function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const { cart, loading: cartLoading, fetchCart } = useCart();

  useEffect(() => {
    if (user) fetchCart();
  }, [user, fetchCart]);

  if (authLoading || cartLoading) return <PageLoading />;

  if (!user) {
    return (
      <EmptyState
        title="Please sign in"
        description="You need to be signed in to view your cart."
        action={{ label: "Sign In", href: "/auth/login" }}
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
