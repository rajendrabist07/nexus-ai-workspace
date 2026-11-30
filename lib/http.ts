import { z } from "zod";

import { auth } from "@/lib/auth";
import { AppError, toApiError, statusForError } from "@/lib/errors";
import { ERROR_CODES } from "@/constants/messages";

/**
 * Shared HTTP helpers for Route Handlers.
 *
 * Centralizes authentication resolution from a `Request`, JSON body parsing
 * with Zod, and consistent error serialization so every API endpoint returns
 * the same error shape and HTTP status.
 */

export interface RequestUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

/** Resolve the authenticated user from a request, or null. */
export async function getSessionFromRequest(request: Request): Promise<RequestUser | null> {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return null;
    const u = session.user;
    return {
      id: u.id,
      email: u.email,
      name: u.name ?? null,
      image: u.image ?? null,
    };
  } catch {
    return null;
  }
}

/** Require an authenticated user; throws 401 otherwise. */
export async function requireUserFromRequest(request: Request): Promise<RequestUser> {
  const user = await getSessionFromRequest(request);
  if (!user) throw AppError.unauthenticated();
  return user;
}

/** Parse and validate a JSON request body. */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw AppError.validation("Request body must be valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw AppError.validation("Invalid input.", parsed.error.issues);
  }
  return parsed.data;
}

/** Standard success response. */
export function ok<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init);
}

/** Convert a thrown error into the standard error response. */
export function fail(error: unknown): Response {
  const payload = toApiError(error);
  return Response.json(payload, { status: statusForError(error) });
}

/** 405 Method Not Allowed response. */
export function methodNotAllowed(): Response {
  return Response.json(
    {
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Method not allowed.",
      },
    },
    { status: 405 },
  );
}

/** 204 No Content response. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}
