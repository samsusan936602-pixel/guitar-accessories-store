import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, unauthorizedError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { listAddresses, createAddress } from "@/server/services/address.service";

const addressSchema = z.object({
  label: z.string().max(50).optional(),
  recipient: z.string().min(1).max(100),
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(1).max(100),
  region: z.string().max(100).optional(),
  postalCode: z.string().min(1).max(20),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  isDefault: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const addresses = await listAddresses(authPayload.id);
    return successResponse({ items: addresses }, requestId);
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

  try {
    const body = await request.json();
    const parsed = addressSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const address = await createAddress(authPayload.id, parsed.data);
    return successResponse(address, requestId, 201);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
