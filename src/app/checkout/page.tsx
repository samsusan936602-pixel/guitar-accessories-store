"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

import { CartSummary } from "@/components/cart/CartSummary";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { useCart } from "@/contexts/CartContext";
import { createCheckoutSession } from "@/lib/client/api";
import type { CheckoutSessionClientConfig } from "@/lib/client/types";

export default function CheckoutPage() {
  const { cart, loading, error: cartError, fetchCart } = useCart();
  const [cartReady, setCartReady] = useState(false);
  const [configuration, setConfiguration] =
    useState<CheckoutSessionClientConfig | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(
    null,
  );
  const sessionRequested = useRef(false);

  const loadCart = useCallback(async () => {
    setCartReady(false);
    await fetchCart();
    setCartReady(true);
  }, [fetchCart]);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  useEffect(() => {
    if (
      !cartReady ||
      !cart?.items.length ||
      sessionRequested.current
    ) {
      return;
    }

    sessionRequested.current = true;
    setCheckoutError(null);
    createCheckoutSession()
      .then(setConfiguration)
      .catch((checkoutFailure) => {
        sessionRequested.current = false;
        setCheckoutError(
          checkoutFailure instanceof Error
            ? checkoutFailure.message
            : "Payment service is unavailable",
        );
      });
  }, [cart, cartReady]);

  const stripePromise = useMemo(
    () =>
      configuration
        ? loadStripe(configuration.publishableKey)
        : null,
    [configuration],
  );

  const retryCheckout = () => {
    sessionRequested.current = false;
    setConfiguration(null);
    setCheckoutError(null);
    void loadCart();
  };

  if (!cartReady || loading) {
    return <PageLoading />;
  }

  if (cartError) {
    return (
      <EmptyState
        title="Unable to load your cart"
        description="Please check your connection and try again."
        action={{
          label: "Try Again",
          onClick: () => void loadCart(),
        }}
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--terracotta)]">
            Secure payment
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[var(--forest)]">
            Checkout
          </h1>
        </div>
        <Link
          href="/cart"
          className="text-sm font-semibold text-[var(--forest)] hover:text-[var(--terracotta)]"
        >
          &larr; Back to cart
        </Link>
      </div>

      <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-10">
        <section
          aria-label="Payment details"
          className="min-h-[540px] lg:col-span-8"
        >
          {checkoutError ? (
            <EmptyState
              title="Checkout is temporarily unavailable"
              description={checkoutError}
              action={{
                label: "Try Again",
                onClick: retryCheckout,
              }}
            />
          ) : stripePromise && configuration ? (
            <EmbeddedCheckoutProvider
              stripe={stripePromise}
              options={{
                clientSecret: configuration.clientSecret,
              }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          ) : (
            <PageLoading />
          )}
        </section>

        <aside className="mt-8 lg:col-span-4 lg:mt-0">
          <div className="lg:sticky lg:top-28">
            <CartSummary cart={cart} checkoutMode />
            <p className="mt-4 text-xs leading-5 text-[var(--forest-soft)]">
              Stripe securely collects your email, United States shipping
              address, tax information, and payment details.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
