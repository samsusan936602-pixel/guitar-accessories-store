import { NextResponse } from "next/server";
import { generateRequestId, successResponse } from "@/lib/server/api-response";

export async function GET() {
  const requestId = generateRequestId();
  return successResponse({ status: "ready" as const }, requestId);
}
