import { NextRequest } from "next/server";
import { z } from "zod";
import { generateRequestId, successResponse, validationError, unauthorizedError, forbiddenError, notFoundError, conflictError, internalError } from "@/lib/server/api-response";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { adminGetProduct, adminUpdateProduct, adminDeleteProduct } from "@/server/services/admin.service";

const adminProductSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().min(1),
  categorySlug: z.string(),
  imageUrl: z.string().url(),
  images: z.array(z.string().url()).optional(),
  brand: z.string().max(100).optional(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string(),
        name: z.string(),
        priceMinor: z.number().int().min(0),
        stock: z.number().int().min(0),
      }),
    )
    .min(1),
});

async function requireAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { error: "auth" as const, user: null };
  if (user.role !== "ADMIN") return { error: "forbidden" as const, user };
  return { error: null, user };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
) {
  const requestId = generateRequestId();
  const { productId } = await params;

  const auth = await requireAdmin(request);
  if (auth.error === "auth") return unauthorizedError(requestId);
  if (auth.error === "forbidden") return forbiddenError(requestId);

  try {
    const product = await adminGetProduct(productId);
    return successResponse(product, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Product not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
) {
  const requestId = generateRequestId();
  const { productId } = await params;

  const auth = await requireAdmin(request);
  if (auth.error === "auth") return unauthorizedError(requestId);
  if (auth.error === "forbidden") return forbiddenError(requestId);

  try {
    const body = await request.json();
    const parsed = adminProductSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));
      return validationError("Validation failed", requestId, fields);
    }

    const product = await adminUpdateProduct(productId, parsed.data);
    return successResponse(product, requestId);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return notFoundError("Product not found", requestId);
      }
      if (error.message === "SLUG_EXISTS") {
        return conflictError("Product slug already exists", requestId);
      }
      if (error.message === "CATEGORY_NOT_FOUND") {
        return validationError("Category not found", requestId);
      }
    }
    return internalError("Internal server error", requestId);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
) {
  const requestId = generateRequestId();
  const { productId } = await params;

  const auth = await requireAdmin(request);
  if (auth.error === "auth") return unauthorizedError(requestId);
  if (auth.error === "forbidden") return forbiddenError(requestId);

  try {
    await adminDeleteProduct(productId);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Product not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
