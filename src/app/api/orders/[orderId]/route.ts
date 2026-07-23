import { NextRequest } from "next/server";
import { generateRequestId, successResponse, unauthorizedError, notFoundError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { getOrder } from "@/server/services/order.service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const requestId = generateRequestId();
  const { orderId } = await params;

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const order = await getOrder(authPayload.id, orderId);
    return successResponse(order, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Order not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
