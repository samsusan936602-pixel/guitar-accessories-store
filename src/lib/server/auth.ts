import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";

let cachedJwtSecret: string | null = null;

/**
 * Resolves the JWT secret lazily (at first use, not module load) so that
 * `next build` does not require AUTH_SECRET, while any production runtime
 * auth operation fails fast when it is missing.
 */
function getJwtSecret(): string {
  if (cachedJwtSecret) return cachedJwtSecret;

  const secret = process.env.AUTH_SECRET;
  if (secret) {
    cachedJwtSecret = secret;
    return cachedJwtSecret;
  }

  if (process.env.NODE_ENV === "production") {
    // Fail-fast: never run production with a known fallback secret.
    throw new Error(
      "AUTH_SECRET environment variable is required in production",
    );
  }

  console.warn(
    "[auth] AUTH_SECRET is not set; using an insecure development fallback secret. Set AUTH_SECRET before deploying.",
  );
  cachedJwtSecret = "dev-secret-change-in-production";
  return cachedJwtSecret;
}

const JWT_EXPIRES_IN = "7d";
const SALT_ROUNDS = 12;
const COOKIE_NAME = "auth_token";

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload | null {
  // Resolve outside try/catch so a missing production secret fails fast
  // instead of being swallowed as an invalid-token result.
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret) as JwtPayload;
  } catch {
    return null;
  }
}

export function getTokenFromRequest(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return null;
}

export async function setAuthCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
}

export async function clearAuthCookie(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
}

export async function getAuthenticatedUser(request: NextRequest) {
  const token = getTokenFromRequest(request);
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  return user;
}

export function requireAuth(request: NextRequest) {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  return verifyToken(token);
}
