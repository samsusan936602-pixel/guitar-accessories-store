import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, errorResponse, internalError } from "@/lib/server/api-response";
import { attachGuestCartCookie, resolveCartOwner } from "@/lib/server/cart-owner";
import { addCartItem } from "@/server/services/cart.service";

const addCartItemSchema = z.object({
  variantId: z.string(),
  quantity: z.number().int().min(1).max(99),
});

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const resolved = await resolveCartOwner(request);
    const body = await request.json();
    const parsed = addCartItemSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return attachGuestCartCookie(
        validationError("Validation failed", requestId, fields),
        resolved,
      );
    }

    const cart = await addCartItem(resolved.owner, parsed.data);
    return attachGuestCartCookie(
      successResponse(cart, requestId),
      resolved,
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "VARIANT_NOT_FOUND") {
        return validationError("Variant not found", requestId);
      }
      if (error.message === "INSUFFICIENT_STOCK") {
        return errorResponse(
          "CONFLICT",
          "Insufficient stock",
          requestId,
          409,
        );
      }
      if (error.message === "QUANTITY_EXCEEDS_LIMIT") {
        return validationError("Quantity must be between 1 and 99", requestId);
      }
    }
    return internalError("Internal server error", requestId);
  }
}
