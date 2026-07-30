import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, notFoundError, errorResponse, internalError } from "@/lib/server/api-response";
import { attachGuestCartCookie, resolveCartOwner } from "@/lib/server/cart-owner";
import { updateCartItem, removeCartItem } from "@/server/services/cart.service";

const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const requestId = generateRequestId();
  const { itemId } = await params;

  try {
    const resolved = await resolveCartOwner(request);
    const body = await request.json();
    const parsed = updateCartItemSchema.safeParse(body);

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

    const cart = await updateCartItem(
      resolved.owner,
      itemId,
      parsed.data,
    );
    return attachGuestCartCookie(
      successResponse(cart, requestId),
      resolved,
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return notFoundError("Cart item not found", requestId);
      }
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const requestId = generateRequestId();
  const { itemId } = await params;

  try {
    const resolved = await resolveCartOwner(request);
    const cart = await removeCartItem(resolved.owner, itemId);
    return attachGuestCartCookie(
      successResponse(cart, requestId),
      resolved,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Cart item not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
