import { NextRequest } from "next/server";
import { generateRequestId, successResponse, unauthorizedError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { clearCart } from "@/server/services/cart.service";

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const cart = await clearCart(authPayload.id);
    return successResponse(cart, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
