import { ok } from "@/lib/http";
import { getAiProviderLabel } from "@/config/api";

/** Liveness/readiness probe. No auth required. */
export async function GET() {
  return ok({
    status: "ok",
    aiProvider: getAiProviderLabel(),
    timestamp: new Date().toISOString(),
  });
}
