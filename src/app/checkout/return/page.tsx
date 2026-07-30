"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert } from "lucide-react";

import { PageLoading } from "@/components/ui/LoadingSpinner";
import { useCart } from "@/contexts/CartContext";
import { getCheckoutSessionStatus } from "@/lib/client/api";
import type { CheckoutSessionStatus } from "@/lib/client/types";

const MAX_STATUS_ATTEMPTS = 10;

export default function CheckoutReturnPage() {
  const { fetchCart } = useCart();
  const [status, setStatus] =
    useState<CheckoutSessionStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const sessionId = new URLSearchParams(
      window.location.search,
    ).get("session_id");

    if (!sessionId) {
      setFailed(true);
      return;
    }

    const checkStatus = async (attempt: number) => {
      try {
        const nextStatus =
          await getCheckoutSessionStatus(sessionId);
        if (cancelled) return;
        setStatus(nextStatus);

        if (
          nextStatus.paymentStatus === "paid" &&
          nextStatus.orderId
        ) {
          await fetchCart();
          return;
        }

        if (
          nextStatus.paymentStatus === "paid" &&
          attempt < MAX_STATUS_ATTEMPTS
        ) {
          timer = setTimeout(
            () => void checkStatus(attempt + 1),
            2_000,
          );
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    void checkStatus(1);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [fetchCart]);

  if (failed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <CircleAlert
          aria-hidden="true"
          className="mx-auto size-12 text-[var(--terracotta)]"
        />
        <h1 className="mt-5 font-display text-4xl font-semibold text-[var(--forest)]">
          We could not verify this checkout
        </h1>
        <p className="mt-3 text-[var(--forest-soft)]">
          No charge status was changed. Please contact support if you
          completed a payment.
        </p>
        <Link
          href="/cart"
          className="mt-6 inline-flex min-h-11 items-center bg-[var(--forest)] px-5 py-3 text-sm font-semibold text-white"
        >
          Return to cart
        </Link>
      </div>
    );
  }

  if (!status) {
    return <PageLoading />;
  }

  if (status.paymentStatus === "paid" && status.orderId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <CheckCircle2
          aria-hidden="true"
          className="mx-auto size-14 text-[var(--sage)]"
        />
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--terracotta)]">
          Payment received
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[var(--forest)]">
          Order confirmed
        </h1>
        <p className="mt-3 text-[var(--forest-soft)]">
          Your order number is{" "}
          <span className="font-semibold text-[var(--ink)]">
            {status.orderId}
          </span>
          . A confirmation has been sent to your email.
        </p>
        <Link
          href="/products"
          className="mt-7 inline-flex min-h-11 items-center bg-[var(--forest)] px-5 py-3 text-sm font-semibold text-white"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  if (status.paymentStatus === "paid") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <PageLoading />
        <h1 className="font-display text-3xl font-semibold text-[var(--forest)]">
          Finalizing your order
        </h1>
        <p className="mt-2 text-[var(--forest-soft)]">
          Payment was received. This page will update when your order
          is ready.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <CircleAlert
        aria-hidden="true"
        className="mx-auto size-12 text-[var(--terracotta)]"
      />
      <h1 className="mt-5 font-display text-4xl font-semibold text-[var(--forest)]">
        Payment not completed
      </h1>
      <p className="mt-3 text-[var(--forest-soft)]">
        Your cart is still available if you would like to try again.
      </p>
      <Link
        href="/checkout"
        className="mt-6 inline-flex min-h-11 items-center bg-[var(--forest)] px-5 py-3 text-sm font-semibold text-white"
      >
        Return to checkout
      </Link>
    </div>
  );
}
