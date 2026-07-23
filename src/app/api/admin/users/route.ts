import { NextRequest } from "next/server";
import { generateRequestId, successResponse, unauthorizedError, forbiddenError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { adminListUsers } from "@/server/services/admin.service";
import { parsePagination } from "@/lib/server/query";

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
    const q = request.nextUrl.searchParams.get("q") || undefined;
    const result = await adminListUsers({ cursor, limit, q });
    return successResponse(result, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
