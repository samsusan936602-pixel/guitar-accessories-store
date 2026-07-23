import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, unauthorizedError, notFoundError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { getAddress, updateAddress, deleteAddress } from "@/server/services/address.service";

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ addressId: string }> },
) {
  const requestId = generateRequestId();
  const { addressId } = await params;

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    const address = await getAddress(authPayload.id, addressId);
    return successResponse(address, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Address not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ addressId: string }> },
) {
  const requestId = generateRequestId();
  const { addressId } = await params;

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

    const address = await updateAddress(authPayload.id, addressId, parsed.data);
    return successResponse(address, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Address not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ addressId: string }> },
) {
  const requestId = generateRequestId();
  const { addressId } = await params;

  const authPayload = await getAuthenticatedUser(request);
  if (!authPayload) {
    return unauthorizedError(requestId);
  }

  try {
    await deleteAddress(authPayload.id, addressId);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Address not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
