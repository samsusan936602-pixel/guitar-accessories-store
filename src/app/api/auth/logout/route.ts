import { NextRequest } from "next/server";
import { generateRequestId, unauthorizedError } from "@/lib/server/api-response";
import { clearAuthCookie, requireAuth } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  const payload = requireAuth(request);
  if (!payload) {
    return unauthorizedError(requestId);
  }

  await clearAuthCookie();

  return new Response(null, { status: 204 });
}
