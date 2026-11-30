/**
 * Barrel for the auth module.
 *
 * The API route (`app/api/auth/[...all]/route.ts`) imports `auth` from
 * `@/lib/auth`; this index keeps that import stable while grouping the
 * server-side auth surface in one place.
 */

export { auth } from "@/lib/auth/auth";
export type { Auth, BetterAuthSession } from "@/lib/auth/auth";
export { getSession, requireSession, getCurrentUserId } from "@/lib/auth/session";
