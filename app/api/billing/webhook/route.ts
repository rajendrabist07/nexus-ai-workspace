import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { upgradeWorkspacePlan } from "@/services/billing.service";
import { logger } from "@/lib/logger";

const webhookSchema = z.object({
  event: z.enum(["subscription.updated", "checkout.completed"]),
  workspaceId: z.string().min(1),
  tier: z.enum(["FREE", "PRO", "ENTERPRISE"]),
});

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("x-webhook-signature");
    if (env.STRIPE_WEBHOOK_SECRET && signature !== env.STRIPE_WEBHOOK_SECRET) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook signature" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = webhookSchema.safeParse(body);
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
