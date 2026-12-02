import { NextResponse } from "next/server";
import { MESSAGES } from "@/constants/messages";

export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;

  constructor(code: ErrorCode, statusCode: number, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { success: false, code: error.code, message: error.message },
      { status: error.statusCode },
    );
  }

  const msg = error instanceof Error ? error.message : String(error);
  if (msg === "QUOTA_EXCEEDED") {
    return NextResponse.json(
      {
        success: false,
        code: "QUOTA_EXCEEDED",
        message: MESSAGES.AI.QUOTA_EXCEEDED,
      },
      { status: 402 },
    );
  }
  if (msg.startsWith("FORBIDDEN")) {
    return NextResponse.json(
      {
        success: false,
        code: "FORBIDDEN",
        message: MESSAGES.AUTH.FORBIDDEN,
      },
      { status: 403 },
    );
  }

  return NextResponse.json(
    {
      success: false,
      code: "INTERNAL_ERROR",
      message: MESSAGES.GENERIC.SERVER_ERROR,
    },
    { status: 500 },
  );
}

export function toActionError(error: unknown): string {
  if (error instanceof AppError) {
    return error.message;
  }
  if (error instanceof Error && error.message === "QUOTA_EXCEEDED") {
    return MESSAGES.AI.QUOTA_EXCEEDED;
  }
  return MESSAGES.GENERIC.SERVER_ERROR;
}
