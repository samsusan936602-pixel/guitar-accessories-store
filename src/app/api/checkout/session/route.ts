import { NextRequest } from "next/server";

import {
  errorResponse,
  generateRequestId,
  internalError,
  successResponse,
  validationError,
} from "@/lib/server/api-response";
import {
  attachGuestCartCookie,
  resolveCartOwner,
} from "@/lib/server/cart-owner";
import { createEmbeddedCheckout } from "@/server/services/checkout.service";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const resolved = await resolveCartOwner(request);
    const session = await createEmbeddedCheckout(resolved.owner);
    return attachGuestCartCookie(
      successResponse(session, requestId),
      resolved,
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CART_EMPTY") {
        return validationError("Your cart is empty", requestId);
      }
      if (
        error.message === "INSUFFICIENT_STOCK" ||
        error.message === "CART_NOT_CHECKOUT_READY"
      ) {
        return errorResponse(
          "CONFLICT",
          "Cart items are no longer available",
          requestId,
          409,
        );
      }
      if (
        error.message.startsWith("MISSING_STRIPE_") ||
        error.message === "MISSING_SITE_URL" ||
        error.message === "INVALID_SITE_URL"
      ) {
        return errorResponse(
          "DEPENDENCY_FAILED",
          "Payment service is unavailable",
          requestId,
          503,
          true,
        );
      }
    }
    return internalError("Unable to initialize checkout", requestId);
  }
}
