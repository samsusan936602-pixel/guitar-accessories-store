import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, unauthorizedError, forbiddenError, notFoundError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { adminGetOrder, adminUpdateOrder } from "@/server/services/admin.service";
import { OrderStatus } from "@/generated/prisma";

const updateOrderSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]),
});

async function requireAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { error: "auth" as const, user: null };
  if (user.role !== "ADMIN") return { error: "forbidden" as const, user };
  return { error: null, user };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const requestId = generateRequestId();
  const { orderId } = await params;

  const auth = await requireAdmin(request);
  if (auth.error === "auth") return unauthorizedError(requestId);
  if (auth.error === "forbidden") return forbiddenError(requestId);

  try {
    const order = await adminGetOrder(orderId);
    return successResponse(order, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Order not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const requestId = generateRequestId();
  const { orderId } = await params;

  const auth = await requireAdmin(request);
  if (auth.error === "auth") return unauthorizedError(requestId);
  if (auth.error === "forbidden") return forbiddenError(requestId);

  try {
    const body = await request.json();
    const parsed = updateOrderSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const order = await adminUpdateOrder(orderId, parsed.data.status as OrderStatus);
    return successResponse(order, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Order not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
