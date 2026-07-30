import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser } from "@/lib/server/auth";

export const GUEST_CART_COOKIE = {
  name: "guest_cart",
  maxAge: 30 * 24 * 60 * 60,
} as const;

export type CartOwner =
  | {
      kind: "user";
      userId: string;
      ownerKey: string;
    }
  | {
      kind: "guest";
      guestTokenHash: string;
      ownerKey: string;
    };

export interface ResolvedCartOwner {
  owner: CartOwner;
  newGuestToken?: string;
}

const GUEST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function hashGuestCartToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function createGuestCartToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function resolveCartOwner(
  request: NextRequest,
): Promise<ResolvedCartOwner> {
  const user = await getAuthenticatedUser(request);
  if (user) {
    return {
      owner: {
        kind: "user",
        userId: user.id,
        ownerKey: `user:${user.id}`,
      },
    };
  }

  const cookieToken = request.cookies.get(GUEST_CART_COOKIE.name)?.value;
  const token =
    cookieToken && GUEST_TOKEN_PATTERN.test(cookieToken)
      ? cookieToken
      : createGuestCartToken();
  const guestTokenHash = hashGuestCartToken(token);

  return {
    owner: {
      kind: "guest",
      guestTokenHash,
      ownerKey: `guest:${guestTokenHash}`,
    },
    ...(token !== cookieToken ? { newGuestToken: token } : {}),
  };
}

export function attachGuestCartCookie<T extends NextResponse>(
  response: T,
  resolved: ResolvedCartOwner,
): T {
  if (!resolved.newGuestToken) {
    return response;
  }

  response.cookies.set({
    name: GUEST_CART_COOKIE.name,
    value: resolved.newGuestToken,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: GUEST_CART_COOKIE.maxAge,
    path: "/",
  });
  return response;
}
