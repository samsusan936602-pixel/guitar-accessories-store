"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { AddressForm } from "@/components/forms/AddressForm";
import { CartSummary } from "@/components/cart/CartSummary";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { showToast } from "@/components/ui/Toast";
import { listAddresses, createOrder } from "@/lib/client/api";
import type { Address, AddressInput } from "@/lib/client/types";

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { cart, loading: cartLoading, fetchCart } = useCart();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (user) {
      fetchCart();
      listAddresses().then((res) => {
        setAddresses(res.items);
        const def = res.items.find((a) => a.isDefault);
        if (def) setSelectedAddressId(def.id);
        if (res.items.length === 0) setShowNewAddress(true);
      });
    }
  }, [user, fetchCart]);

  if (authLoading || cartLoading) return <PageLoading />;

  if (!user) {
    return (
      <EmptyState
        title="Please sign in"
        description="You need to be signed in to checkout."
        action={{ label: "Sign In", href: "/auth/login" }}
      />
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Add some products before checking out."
        action={{ label: "Browse Products", href: "/products" }}
      />
    );
  }

  const handleNewAddress = async (data: AddressInput) => {
    const { listAddresses: refresh } = await import("@/lib/client/api");
    const res = await refresh();
    setAddresses(res.items);
    const newAddr = res.items[res.items.length - 1];
    if (newAddr) setSelectedAddressId(newAddr.id);
    setShowNewAddress(false);
    showToast("Address saved", "success");
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      showToast("Please select a shipping address", "error");
      return;
    }
    setSubmitting(true);
    try {
      await createOrder(selectedAddressId, note || undefined);
      showToast("Order placed successfully!", "success");
      router.push("/account/orders");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to place order", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900">Checkout</h1>
      <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-8 space-y-8">
          {/* Shipping Address */}
          <section>
            <h2 className="text-lg font-semibold text-gray-900">Shipping Address</h2>
            {addresses.length > 0 && !showNewAddress && (
              <div className="mt-4 space-y-3">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`block cursor-pointer rounded-lg border p-4 transition-colors ${
                      selectedAddressId === addr.id
                        ? "border-indigo-600 bg-indigo-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      value={addr.id}
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="text-indigo-600"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-900">
                      {addr.label ? `${addr.label}: ` : ""}
                      {addr.recipient}
                    </span>
                    <p className="mt-1 ml-6 text-sm text-gray-600">
                      {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}, {addr.city}, {addr.region} {addr.postalCode}
                    </p>
                  </label>
                ))}
                <button
                  onClick={() => setShowNewAddress(true)}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
                >
                  + Add new address
                </button>
              </div>
            )}
            {(showNewAddress || addresses.length === 0) && (
              <div className="mt-4">
                <AddressForm onSubmit={handleNewAddress} submitLabel="Save Address" />
                {addresses.length > 0 && (
                  <button
                    onClick={() => setShowNewAddress(false)}
                    className="mt-2 text-sm text-gray-600 hover:text-gray-900"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Order Note */}
          <section>
            <h2 className="text-lg font-semibold text-gray-900">Order Note</h2>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional notes for your order..."
              maxLength={500}
              rows={3}
              className="mt-2 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </section>

          {/* Payment notice */}
          <section className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
            <p className="text-sm text-yellow-800">
              <strong>Note:</strong> Online payment is not yet available. Your order will be placed and confirmed manually.
            </p>
          </section>
        </div>

        <div className="mt-8 lg:col-span-4 lg:mt-0">
          <CartSummary cart={cart} />
          <button
            onClick={handlePlaceOrder}
            disabled={submitting || !selectedAddressId}
            className="mt-4 w-full rounded-lg bg-indigo-600 px-6 py-3 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? "Placing Order..." : "Place Order"}
          </button>
          <Link
            href="/cart"
            className="mt-3 block text-center text-sm text-indigo-600 hover:text-indigo-800"
          >
            &larr; Back to Cart
          </Link>
        </div>
      </div>
    </div>
  );
}
