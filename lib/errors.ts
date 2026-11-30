import { ERROR_CODES, errorStatus, type ErrorCode } from "@/constants/messages";

/**
 * Application error with a stable, serializable code and HTTP status.
 *
 * Route handlers and server actions throw `AppError`; a shared `toApiError`
 * helper converts them (and unknown errors) into the standard error payload.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = errorStatus(code);
    this.details = details;
  }

  static unauthenticated(message = "You must be signed in to continue."): AppError {
    return new AppError(ERROR_CODES.UNAUTHENTICATED, message);
  }

  static forbidden(message = "You do not have permission to perform this action."): AppError {
    return new AppError(ERROR_CODES.FORBIDDEN, message);
  }

  static notFound(message = "The requested resource was not found."): AppError {
    return new AppError(ERROR_CODES.NOT_FOUND, message);
  }

  static validation(message = "Invalid input.", details?: unknown): AppError {
    return new AppError(ERROR_CODES.VALIDATION_ERROR, message, details);
  }

  static conflict(message = "This action conflicts with the current state."): AppError {
    return new AppError(ERROR_CODES.CONFLICT, message);
  }

  static rateLimited(message = "Too many requests. Please slow down."): AppError {
    return new AppError(ERROR_CODES.RATE_LIMITED, message);
  }

  static quotaExceeded(message = "You have reached your AI credit limit.") {
    return new AppError(ERROR_CODES.QUOTA_EXCEEDED, message);
  }

  static internal(message = "An unexpected error occurred."): AppError {
    return new AppError(ERROR_CODES.INTERNAL, message);
  }
}

/** Convert any thrown value into the standard API error payload. */
export function toApiError(error: unknown): {
  error: { code: ErrorCode; message: string; details?: unknown };
} {
  if (error instanceof AppError) {
    return { error: { code: error.code, message: error.message, details: error.details } };
  }

  if (error instanceof Error) {
    // better-auth / framework errors that imply unauthenticated sessions.
    if (/unauthorized|unauthenticated|no session/i.test(error.message)) {
      return {
        error: {
          code: ERROR_CODES.UNAUTHENTICATED,
          message: "You must be signed in to continue.",
        },
      };
    }
    return {
      error: { code: ERROR_CODES.INTERNAL, message: error.message },
    };
  }

  return { error: { code: ERROR_CODES.INTERNAL, message: "An unexpected error occurred." } };
}

/** HTTP status for an arbitrary thrown value. */
export function statusForError(error: unknown): number {
  if (error instanceof AppError) return error.status;
  if (error instanceof Error && /unauthorized|unauthenticated|no session/i.test(error.message)) {
    return 401;
  }
  return 500;
}
