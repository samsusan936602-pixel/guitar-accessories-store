import { NextRequest } from "next/server";
import { generateRequestId, successResponse, internalError } from "@/lib/server/api-response";
import { attachGuestCartCookie, resolveCartOwner } from "@/lib/server/cart-owner";
import { clearCart } from "@/server/services/cart.service";

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const resolved = await resolveCartOwner(request);
    const cart = await clearCart(resolved.owner);
    return attachGuestCartCookie(
      successResponse(cart, requestId),
      resolved,
    );
  } catch {
    return internalError("Internal server error", requestId);
  }
}
