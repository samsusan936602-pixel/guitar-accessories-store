import { NextRequest } from "next/server";
import { generateRequestId, successResponse, unauthorizedError, forbiddenError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { adminListOrders } from "@/server/services/admin.service";
import { parsePagination } from "@/lib/server/query";
import { OrderStatus } from "@/generated/prisma";

async function requireAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { error: "auth" as const, user: null };
  if (user.role !== "ADMIN") return { error: "forbidden" as const, user };
  return { error: null, user };
}

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  const auth = await requireAdmin(request);
  if (auth.error === "auth") return unauthorizedError(requestId);
  if (auth.error === "forbidden") return forbiddenError(requestId);

  try {
    const { cursor, limit } = parsePagination(request.nextUrl.searchParams);
    const statusParam = request.nextUrl.searchParams.get("status");
    const q = request.nextUrl.searchParams.get("q") || undefined;

    let status: OrderStatus | undefined;
    if (statusParam && Object.values(OrderStatus).includes(statusParam as OrderStatus)) {
      status = statusParam as OrderStatus;
    }

    const result = await adminListOrders({ cursor, limit, status, q });
    return successResponse(result, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
