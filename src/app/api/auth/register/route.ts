import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, conflictError, internalError } from "@/lib/server/api-response";
import { registerUser } from "@/server/services/auth.service";
import { setAuthCookie } from "@/lib/server/auth";

const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100),
});

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const result = await registerUser(parsed.data);
    await setAuthCookie(result.token);

    return successResponse(result, requestId, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_EXISTS") {
      return conflictError("Email already registered", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
