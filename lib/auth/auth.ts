import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";

import { prisma } from "@/lib/prisma/client";
import { env } from "@/lib/env";

/**
 * Better Auth instance.
 *
 * Uses the Prisma adapter against our normalized schema. Model names are
 * pinned explicitly so the adapter maps to `User`, `Session`, `Account` and
 * `VerificationToken` (the latter deviates from better-auth's default
 * `Verification` name, hence the explicit mapping).
 */
export const auth = betterAuth({
  appName: env.NEXT_PUBLIC_APP_NAME,

  database: prismaAdapter(prisma, {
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

export type Auth = typeof auth;
export type BetterAuthSession = Awaited<ReturnType<Auth["api"]["getSession"]>>;
