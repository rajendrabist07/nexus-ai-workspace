import { z } from "zod";

/**
 * Strict environment validation.
 *
 * Required variables fail fast at process start so misconfiguration surfaces
 * immediately instead of as confusing runtime errors. Optional variables get
 * safe defaults so the app runs out-of-the-box (e.g. offline AI mock).
 *
 * `BETTER_AUTH_URL` is optional: it is the app's base URL, the same value as
 * `NEXT_PUBLIC_APP_URL`, so it is derived from it when not set explicitly.
 */

const envSchema = z.object({
  // --- Required ---
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z.string().min(8, "BETTER_AUTH_SECRET must be at least 8 characters"),
  // Optional: derived from NEXT_PUBLIC_APP_URL when not provided.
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

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    // Throw with a clear, actionable message rather than a cryptic stack.
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  // Derive BETTER_AUTH_URL from NEXT_PUBLIC_APP_URL when not set explicitly.
  // Both represent the app's base URL, so this avoids requiring a duplicate.
  const betterAuthUrl = parsed.data.BETTER_AUTH_URL || parsed.data.NEXT_PUBLIC_APP_URL;

  return { ...parsed.data, BETTER_AUTH_URL: betterAuthUrl };
}

export const env: Env = loadEnv();
