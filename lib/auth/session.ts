import { headers } from "next/headers";

import { auth, type BetterAuthSession } from "@/lib/auth/auth";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

/**
 * Session helpers for server components, route handlers and server actions.
 *
 * `getSession` never throws: a missing/invalid session yields `null` so
 * callers can branch on authentication. `requireSession` throws for guarded
 * code paths that must have an authenticated user.
 */

export async function getSession(): Promise<BetterAuthSession> {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    return session ?? null;
  } catch (error) {
    logger.warn("Session lookup failed", { error });
    return null;
  }
}

/** Returns the authenticated session, or throws an unauthenticated error. */
export async function requireSession(): Promise<NonNullable<BetterAuthSession>> {
  const session = await getSession();
  if (!session?.user) {
    throw AppError.unauthenticated();
  }
  return session;
}

/** Convenience: the current user id, or null. */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getSession();
  return session?.user?.id ?? null;
}
