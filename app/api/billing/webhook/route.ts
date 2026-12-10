import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { parseJsonBody } from "@/lib/http";
import { upgradeWorkspacePlan } from "@/services/billing.service";
import { logger } from "@/lib/logger";

const webhookSchema = z.object({
  event: z.enum(["subscription.updated", "checkout.completed"]),
  workspaceId: z.string().min(1),
  tier: z.enum(["FREE", "PRO", "ENTERPRISE"]),
});

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request) {
  try {
    if (!env.STRIPE_WEBHOOK_SECRET) {
      return NextResponse.json(
        { success: false, message: "Billing webhook is not configured" },
        { status: 503 },
      );
    }

    const signature = request.headers.get("x-webhook-signature");
    if (!signature || !timingSafeMatch(signature, env.STRIPE_WEBHOOK_SECRET)) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook signature" },
        { status: 401 },
      );
    }

    const jsonBody = await parseJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const parsed = webhookSchema.safeParse(jsonBody.data);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook payload" },
        { status: 400 },
      );
    }

    const updated = await upgradeWorkspacePlan(
      parsed.data.workspaceId,
      parsed.data.tier,
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logger.error("Billing webhook error", "api/billing/webhook", {
      error: String(error),
    });
    return NextResponse.json(
      { success: false, message: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
