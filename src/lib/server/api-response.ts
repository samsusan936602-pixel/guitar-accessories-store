import { NextRequest, NextResponse } from "next/server";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "DEPENDENCY_FAILED"
  | "INTERNAL_ERROR";

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  retryable: boolean;
  fields?: FieldError[];
}

export interface SuccessResponse<T> {
  ok: true;
  data: T;
  requestId: string;
}

export interface ErrorResponse {
  ok: false;
  error: ApiError;
  requestId: string;
}

export function generateRequestId(): string {
  return crypto.randomUUID();
}

export function successResponse<T>(
  data: T,
  requestId: string,
  status = 200,
): NextResponse<SuccessResponse<T>> {
  return NextResponse.json(
    { ok: true as const, data, requestId },
    { status },
  );
}

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  requestId: string,
  status: number,
  retryable = false,
  fields?: FieldError[],
): NextResponse<ErrorResponse> {
  return NextResponse.json(
    {
      ok: false as const,
      error: { code, message, retryable, ...(fields && { fields }) },
      requestId,
    },
    { status },
  );
}

export function validationError(
  message: string,
  requestId: string,
  fields?: FieldError[],
): NextResponse<ErrorResponse> {
  return errorResponse("VALIDATION_ERROR", message, requestId, 400, false, fields);
}

export function unauthorizedError(requestId: string): NextResponse<ErrorResponse> {
  return errorResponse("UNAUTHENTICATED", "Authentication required", requestId, 401);
}

export function forbiddenError(requestId: string): NextResponse<ErrorResponse> {
  return errorResponse("FORBIDDEN", "Insufficient permissions", requestId, 403);
}

export function notFoundError(
  message: string,
  requestId: string,
): NextResponse<ErrorResponse> {
  return errorResponse("NOT_FOUND", message, requestId, 404);
}

export function conflictError(
  message: string,
  requestId: string,
): NextResponse<ErrorResponse> {
  return errorResponse("CONFLICT", message, requestId, 409);
}

export function internalError(
  message: string,
  requestId: string,
): NextResponse<ErrorResponse> {
  return errorResponse("INTERNAL_ERROR", message, requestId, 500, true);
}

export function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return "Internal server error";
}
