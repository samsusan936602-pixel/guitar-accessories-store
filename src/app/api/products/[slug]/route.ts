import { NextRequest } from "next/server";
import { generateRequestId, successResponse, notFoundError, internalError } from "@/lib/server/api-response";
import { getProductBySlug } from "@/server/services/product.service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const requestId = generateRequestId();
  const { slug } = await params;

  try {
    const product = await getProductBySlug(slug);
    return successResponse(product, requestId);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return notFoundError("Product not found", requestId);
    }
    return internalError("Internal server error", requestId);
  }
}
