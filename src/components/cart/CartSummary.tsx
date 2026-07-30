import type { Cart } from "@/lib/client/types";
import { shippingMinorForSubtotal } from "@/lib/checkout-rules";
import { formatPrice } from "@/lib/utils";
import Link from "next/link";

interface CartSummaryProps {
  cart: Cart;
  checkoutMode?: boolean;
}

export function CartSummary({
  cart,
  checkoutMode = false,
}: CartSummaryProps) {
  const shippingMinor = shippingMinorForSubtotal(
    cart.subtotalMinor,
  );
  const estimatedTotal = cart.subtotalMinor + shippingMinor;

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-6">
      <h2 className="text-lg font-semibold text-gray-900">Order Summary</h2>
      <dl className="mt-4 space-y-3">
        <div className="flex justify-between text-sm">
          <dt className="text-gray-600">Items ({cart.itemCount})</dt>
          <dd className="text-gray-900">{formatPrice(cart.subtotalMinor, cart.currency)}</dd>
        </div>
        <div className="flex justify-between text-sm">
          <dt className="text-gray-600">Shipping</dt>
          <dd className="text-gray-900">
            {shippingMinor === 0
              ? "Free"
              : formatPrice(shippingMinor, cart.currency)}
          </dd>
        </div>
        <p className="text-xs leading-5 text-gray-500">
          Free shipping at $50. Otherwise $7.95.
        </p>
        <div className="flex justify-between text-sm">
          <dt className="text-gray-600">Tax</dt>
          <dd className="text-gray-900">Calculated by Stripe</dd>
        </div>
        <hr />
        <div className="flex justify-between text-base font-semibold">
          <dt className="text-gray-900">Before tax</dt>
          <dd className="text-gray-900">
            {formatPrice(estimatedTotal, cart.currency)}
          </dd>
        </div>
      </dl>
      {!checkoutMode && (
        <Link
          href="/checkout"
          className="mt-6 block w-full rounded-lg bg-indigo-600 px-6 py-3 text-center text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
        >
          Proceed to Checkout
        </Link>
      )}
      <Link
        href="/products"
        className="mt-3 block text-center text-sm text-indigo-600 hover:text-indigo-800"
      >
        Continue Shopping
      </Link>
    </div>
  );
}
