import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  const rate = checkRateLimit(`auth:${ip}`, 15, 60_000);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          message:
            "Too many authentication attempts. Please wait a minute and try again.",
        },
      },
      { status: 429 },
    );
  }

  return handler.POST(request);
}
