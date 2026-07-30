import { NextRequest } from "next/server";
import { generateRequestId, successResponse, internalError } from "@/lib/server/api-response";
import { attachGuestCartCookie, resolveCartOwner } from "@/lib/server/cart-owner";
import { getCart } from "@/server/services/cart.service";

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const resolved = await resolveCartOwner(request);
    const cart = await getCart(resolved.owner);
    return attachGuestCartCookie(
      successResponse(cart, requestId),
      resolved,
    );
  } catch {
    return internalError("Internal server error", requestId);
  }
}
