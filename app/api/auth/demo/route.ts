import crypto from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import { getRequestId, logger } from "@/lib/logger";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const rate = await checkRateLimitWithPolicy(
    `auth:demo:${ip}`,
    10,
    60_000,
    "open",
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, message: "Too many demo requests. Please wait a minute." },
      { status: 429 },
    );
  }

  try {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `recruiter-demo-${suffix}@demo.nexus.local`;
    const password = crypto.randomBytes(18).toString("base64url");
    const name = "Recruiter Evaluator";

    const response = await auth.api.signUpEmail({
      body: { email, password, name },
      headers: request.headers,
      asResponse: true,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "Demo sign-up failed");
      logger.warn("Demo session creation failed", "api/auth/demo", {
        requestId,
        status: response.status,
        errText,
      });
      return NextResponse.json(
        { success: false, message: "Unable to initialize demo workspace." },
        { status: 500 },
      );
    }

    const res = NextResponse.json({
      success: true,
      email,
      redirectTo: "/",
    });

    const setCookies =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];
    if (setCookies.length > 0) {
      for (const cookie of setCookies) {
        res.headers.append("set-cookie", cookie);
      }
    } else {
      const fallbackCookie = response.headers.get("set-cookie");
      if (fallbackCookie) {
        res.headers.set("set-cookie", fallbackCookie);
      }
    }

    return res;
  } catch (error) {
    logger.error("Demo auth endpoint error", "api/auth/demo", {
      requestId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, message: "Could not start demo session." },
      { status: 500 },
    );
  }
}
