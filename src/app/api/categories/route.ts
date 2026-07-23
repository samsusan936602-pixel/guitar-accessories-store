import { NextRequest } from "next/server";
import { generateRequestId, successResponse, internalError } from "@/lib/server/api-response";
import { listCategories } from "@/server/services/product.service";

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();

  try {
    const categories = await listCategories();
    return successResponse({ items: categories }, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
