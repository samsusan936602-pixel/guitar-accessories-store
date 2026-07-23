import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, errorResponse, internalError } from "@/lib/server/api-response";
import { loginUser } from "@/server/services/auth.service";
import { setAuthCookie } from "@/lib/server/auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const result = await loginUser(parsed.data);
    await setAuthCookie(result.token);

    return successResponse(result, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
      return errorResponse(
        "UNAUTHENTICATED",
        "Invalid email or password",
        requestId,
        401,
      );
    }
    return internalError("Internal server error", requestId);
  }
}
