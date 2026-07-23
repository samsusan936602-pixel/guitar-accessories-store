import { NextRequest } from "next/server";
import { generateRequestId, successResponse, unauthorizedError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { toUserDto } from "@/server/services/user.mapper";

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return unauthorizedError(requestId);
    }

    return successResponse(toUserDto(user), requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
