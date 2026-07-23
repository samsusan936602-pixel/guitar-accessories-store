import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, unauthorizedError, internalError, conflictError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { getProfile, updateProfile } from "@/server/services/user.service";

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().max(255).optional(),
});

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const profile = await getProfile(authPayload.id);
    return successResponse(profile, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}

export async function PATCH(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const profile = await updateProfile(authPayload.id, parsed.data);
    return successResponse(profile, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_EXISTS") {
      return conflictError("Email already in use", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
