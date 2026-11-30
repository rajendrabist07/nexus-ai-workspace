import { z } from "zod";

/**
 * Environment configuration.
 *
 * `loadEnv` is intentionally **non-throwing** at module load: the build
 * process does not need a database connection, so a missing runtime secret
 * (e.g. DATABASE_URL) must not fail the build. Every field has a default so
 * `safeParse` always succeeds and `env` always has a valid shape.
 *
 * Use `validateEnv()` at runtime — when the app actually needs the
 * database/auth config — to fail fast with a clear message if a required
 * variable is missing or invalid.
 *
 * `BETTER_AUTH_URL` is derived from `NEXT_PUBLIC_APP_URL` when not set
 * explicitly: both represent the app's base URL.
 */

const envSchema = z.object({
  // --- Required at runtime (empty default so load never throws) ---
  DATABASE_URL: z.string().default(""),
  BETTER_AUTH_SECRET: z.string().default(""),
  BETTER_AUTH_URL: z.string().min(1).optional(),

  // --- Optional app ---
  NEXT_PUBLIC_APP_URL: z.string().min(1).default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("Nexus AI Workspace"),

  // --- Optional AI providers (empty → offline mock) ---
  AI_BASE_URL: z.string().default(""),
  AI_API_KEY: z.string().default(""),
  AI_MODEL: z.string().default("gpt-4o-mini"),
  AI_MAX_TOKENS: z.coerce.number().int().positive().default(2048),
  OPENAI_API_KEY: z.string().default(""),
  GEMINI_API_KEY: z.string().default(""),

  // --- Optional billing ---
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  RAZORPAY_KEY_ID: z.string().default(""),
  RAZORPAY_KEY_SECRET: z.string().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(""),

  // --- Optional observability ---
  LOG_LEVEL: z
    .enum(["debug", "info", "warn", "error"])
    .default("info"),
});

export type Env = z.infer<typeof envSchema> & { BETTER_AUTH_URL: string };

const FALLBACK_APP_URL = "http://localhost:3000";

/**
 * Load and normalize environment variables. Never throws — returns a fully
 * populated object (with defaults) so module import never breaks the build.
 */
function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  const data = parsed.success ? parsed.data : ({} as z.infer<typeof envSchema>);

  const betterAuthUrl =
    data.BETTER_AUTH_URL || data.NEXT_PUBLIC_APP_URL || FALLBACK_APP_URL;

  return {
    ...data,
    DATABASE_URL: data.DATABASE_URL ?? "",
    BETTER_AUTH_SECRET: data.BETTER_AUTH_SECRET ?? "",
    BETTER_AUTH_URL: betterAuthUrl,
  } as Env;
}

/**
 * Strict validation for runtime use. Throws a clear, actionable message if a
 * required variable is missing or invalid. Call this where the app actually
 * needs the database/auth configuration (e.g. the Prisma client, auth setup)
 * rather than at module load time.
 */
export function validateEnv(): void {
  const issues: string[] = [];

  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.trim() === "") {
    issues.push("  - DATABASE_URL: is required");
  }
  if (
    !process.env.BETTER_AUTH_SECRET ||
    process.env.BETTER_AUTH_SECRET.length < 8
  ) {
    issues.push("  - BETTER_AUTH_SECRET: must be at least 8 characters");
  }

  if (issues.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n${issues.join("\n")}\n` +
        `Set these in your deployment environment (e.g. Vercel project settings).`,
    );
  }
}

export const env: Env = loadEnv();
