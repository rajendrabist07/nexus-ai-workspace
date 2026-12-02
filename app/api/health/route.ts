import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { getRequestId, logger } from "@/lib/logger";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  let dbStatus: "ok" | "down" = "ok";

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = "down";
    logger.error("Health check DB ping failed", "api/health", { requestId });
  }

  const status = dbStatus === "ok" ? "ok" : "degraded";
  const payload = {
    status,
    version: process.env.npm_package_version ?? "0.1.0",
    db: dbStatus,
    time: new Date().toISOString(),
  };

  return NextResponse.json(payload, {
    status: dbStatus === "ok" ? 200 : 503,
    headers: {
      "X-Request-Id": requestId,
      "Cache-Control": "no-store",
    },
  });
}
