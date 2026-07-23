import { NextRequest } from "next/server";
import { generateRequestId, successResponse, unauthorizedError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { getCart } from "@/server/services/cart.service";

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const cart = await getCart(authPayload.id);
    return successResponse(cart, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
