import { NextRequest } from "next/server";
import { generateRequestId, successResponse, internalError } from "@/lib/server/api-response";
import { listProducts } from "@/server/services/product.service";
import { parsePagination } from "@/lib/server/query";

export async function GET(request: NextRequest) {
  const requestId = generateRequestId();
  const { searchParams } = request.nextUrl;

  try {
    const { cursor, limit } = parsePagination(searchParams);

    const result = await listProducts({
      cursor,
      limit,
      category: searchParams.get("category") || undefined,
      q: searchParams.get("q") || undefined,
      sort: searchParams.get("sort") || undefined,
      minPrice: searchParams.has("minPrice")
        ? Number(searchParams.get("minPrice"))
        : undefined,
      maxPrice: searchParams.has("maxPrice")
        ? Number(searchParams.get("maxPrice"))
        : undefined,
    });

    return successResponse(result, requestId);
  } catch {
    return internalError("Internal server error", requestId);
  }
}
