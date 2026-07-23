import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, unauthorizedError, errorResponse, conflictError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { createOrder, listOrders } from "@/server/services/order.service";
import { parsePagination } from "@/lib/server/query";

const createOrderSchema = z.object({
  shippingAddressId: z.string(),
  note: z.string().max(500).optional(),
});

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const { cursor, limit } = parsePagination(request.nextUrl.searchParams);
    const result = await listOrders(authPayload.id, { cursor, limit });
    return successResponse(result, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  const idempotencyKey = request.headers.get("idempotency-key");
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    return validationError(
      "Idempotency-Key header is required (16-128 characters)",
      requestId,
    );
  }

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const order = await createOrder(authPayload.id, parsed.data, idempotencyKey);
    return successResponse(order, requestId, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ADDRESS_NOT_FOUND") {
        return validationError("Shipping address not found", requestId);
      }
      if (error.message === "CART_EMPTY") {
        return conflictError("Cart is empty", requestId);
      }
      if (error.message === "INSUFFICIENT_STOCK") {
        return conflictError("Insufficient stock for one or more items", requestId);
      }
    }
    return internalError("Internal server error", requestId);
  }
}
