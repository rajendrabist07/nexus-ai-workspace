"use client";

import { createAuthClient } from "better-auth/react";

/**
 * Client-side auth client.
 *
 * Wraps better-auth's React client so components can sign in/out, read the
 * session, and call auth actions without hand-rolling fetch calls. The base
 * URL points at this app so the auth endpoints resolve correctly.
 */
export const authClient = createAuthClient({
  baseURL:
    process.env.NEXT_PUBLIC_APP_URL ??
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"),
});

export const { useSession, signIn, signOut, signUp, getSession, updateUser } = authClient;
