import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth/auth";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

const handler = toNextJsHandler(auth);

export async function GET(request: Request) {
  try {
    return await handler.GET(request);
  } catch (error) {
    logger.error("Auth GET error", "api/auth", { error: String(error) });
    return NextResponse.json(
      { error: { message: "Authentication service error." } },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  const rate = await checkRateLimitWithPolicy(`auth:${ip}`, 15, 60_000, "closed");

  if (!rate.allowed) {
    const retryAfter = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error: {
          message: `Too many authentication attempts. Please wait ${retryAfter}s and try again.`,
        },
      },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  try {
    return await handler.POST(request);
  } catch (error) {
    logger.error("Auth POST error", "api/auth", { error: String(error) });
    return NextResponse.json(
      {
        error: {
          message:
            "Authentication failed. Verify database schema is synced (prisma db push).",
        },
      },
      { status: 500 },
    );
  }
}
