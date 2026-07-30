import { NextRequest } from "next/server";

import {
  errorResponse,
  generateRequestId,
  internalError,
  notFoundError,
  successResponse,
} from "@/lib/server/api-response";
import {
  attachGuestCartCookie,
  resolveCartOwner,
} from "@/lib/server/cart-owner";
import { getCheckoutSessionStatus } from "@/server/services/checkout.service";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const requestId = generateRequestId();
  const { sessionId } = await params;
  if (!/^cs_(?:test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    return notFoundError("Checkout session not found", requestId);
  }

  try {
    const resolved = await resolveCartOwner(request);
    const status = await getCheckoutSessionStatus(
      resolved.owner,
      sessionId,
    );
    return attachGuestCartCookie(
      successResponse(status, requestId),
      resolved,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Checkout session not found", requestId);
    }
    if (
      error instanceof Error &&
      error.message.startsWith("MISSING_STRIPE_")
    ) {
      return errorResponse(
        "DEPENDENCY_FAILED",
        "Payment service is unavailable",
        requestId,
        503,
        true,
      );
    }
    return internalError("Unable to retrieve checkout", requestId);
  }
}
