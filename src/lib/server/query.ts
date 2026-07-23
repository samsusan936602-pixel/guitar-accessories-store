import { z } from "zod";
import { NextRequest } from "next/server";

export function parseQueryParams<T>(searchParams: URLSearchParams, schema: z.ZodSchema<T>): T {
  const raw: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  return schema.parse(raw);
}

export function getSearchParams(request: NextRequest) {
  return request.nextUrl.searchParams;
}

export interface PaginationParams {
  cursor?: string;
  limit: number;
}

export function parsePagination(searchParams: URLSearchParams): PaginationParams {
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 100);
  const cursor = searchParams.get("cursor") || undefined;
  return { cursor, limit };
}
