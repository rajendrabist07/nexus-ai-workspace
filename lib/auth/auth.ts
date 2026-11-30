import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";

import { getPrisma } from "@/lib/prisma/client";
import { env, validateEnv } from "@/lib/env";

/**
 * Better Auth instance.
 *
 * Uses the Prisma adapter against our normalized schema. Model names are
 * pinned explicitly so the adapter maps to `User`, `Session`, `Account` and
 * `VerificationToken` (the latter deviates from better-auth's default
 * `Verification` name, hence the explicit mapping).
 *
 * The instance is constructed **lazily**: `betterAuth` and its adapter are
 * built on first access, not at module load. This keeps the build from
 * initializing the database/auth stack (and validating the environment)
 * when it does not need it.
 */

function createAuth() {
  // Fail fast with a clear message if auth config is missing at runtime.
  validateEnv();

  return betterAuth({
    appName: env.NEXT_PUBLIC_APP_NAME,

    database: prismaAdapter(getPrisma(), {
      provider: "postgresql",
      transaction: true,
    }),

    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      autoSignIn: true,
    },

    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh session daily
      modelName: "Session",
    },

    user: {
      modelName: "User",
      additionalFields: {
        name: { type: "string", required: false },
      },
    },

    account: {
      modelName: "Account",
    },

    verification: {
      modelName: "VerificationToken",
    },

    advanced: {
      useISODate: false,
      defaultCookieAttributes: {
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
    },

    trustedOrigins: [env.BETTER_AUTH_URL],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;

let _auth: AuthInstance | undefined;

/** Get the singleton auth instance, creating it on first use. */
export function getAuth(): AuthInstance {
  if (!_auth) {
    _auth = createAuth();
  }
  return _auth;
}

/**
 * Lazy auth proxy. Property access (e.g. `auth.api.getSession`,
 * `auth.handler`) resolves to the real instance on first use, so the build
 * never initializes auth or validates the environment.
 */
export const auth = new Proxy({} as AuthInstance, {
  get(_target, prop) {
    return (getAuth() as unknown as Record<PropertyKey, unknown>)[prop];
  },
});

export type Auth = AuthInstance;
export type BetterAuthSession = Awaited<ReturnType<Auth["api"]["getSession"]>>;
