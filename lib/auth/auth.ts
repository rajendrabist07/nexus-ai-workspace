import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma/client";
import { PLAN_TIERS } from "@/constants/plans";
import { logger } from "@/lib/logger";

function resolveTrustedOrigins(request?: Request): string[] {
  const origins = new Set<string>([
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
  ]);

  if (process.env.NEXT_PUBLIC_APP_URL) {
    origins.add(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.BETTER_AUTH_URL) {
    origins.add(process.env.BETTER_AUTH_URL);
  }
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  const reqOrigin = request?.headers.get("origin");
  if (
    reqOrigin &&
    (reqOrigin.startsWith("http://localhost:") ||
      reqOrigin.startsWith("http://127.0.0.1:") ||
      reqOrigin.endsWith(".vercel.app"))
  ) {
    origins.add(reqOrigin);
  }

  return Array.from(origins);
}

export const auth = betterAuth({
  baseURL:
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: resolveTrustedOrigins,

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },

  advanced: {
    cookiePrefix: "nexus_auth",
    useSecureCookies: process.env.NODE_ENV === "production",
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            const baseSlug = (user.name ?? user.email.split("@")[0] ?? "workspace")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")
              .slice(0, 24);
            const slug = `${baseSlug || "ws"}-${user.id.slice(-5).toLowerCase()}`;
            const periodStart = new Date();
            const periodEnd = new Date(periodStart);
            periodEnd.setMonth(periodEnd.getMonth() + 1);

            await prisma.workspace.create({
              data: {
                name: `${user.name ?? "Personal"}'s Workspace`,
                slug,
                description: "Default personal AI workspace",
                memberships: {
                  create: {
                    userId: user.id,
                    role: "OWNER",
                  },
                },
                subscription: {
                  create: {
                    tier: "FREE",
                    status: "ACTIVE",
                    monthlyCredits: PLAN_TIERS.FREE.monthlyCredits,
                    creditsUsed: 0,
                    periodStart,
                    periodEnd,
                  },
                },
              },
            });
          } catch (error) {
            logger.warn(
              "Auto-workspace provisioning skipped",
              "lib/auth/auth",
              { error: String(error) },
            );
          }
        },
      },
    },
  },
});
