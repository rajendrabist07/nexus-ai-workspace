"use server";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import {
  getOrCreateSubscription,
  startOfNextMonth,
  PLAN_MONTHLY_CREDITS,
} from "@/lib/ai/usage";
import {
  selectPlanSchema,
  type SelectPlanInput,
} from "@/lib/validations/billing";

/**
 * Billing server actions.
 *
 * `selectPlan` is the fully functional, database-backed plan switcher: it
 * updates the workspace subscription's tier, replenishes the credit pool, and
 * resets the monthly counter. Payment-provider portals are handled by the
 * `/api/billing/portal` route handler when credentials are configured.
 */

/** Switch the workspace subscription plan. Requires `billing:manage`. */
export async function selectPlan(
  workspaceId: string,
  input: SelectPlanInput,
): Promise<{ plan: string; creditsBalance: number; billingInterval: string }> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "billing:manage");

  const parsed = selectPlanSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid plan input.", parsed.error.issues);
  }
  const { plan, billingInterval } = parsed.data;

  const existing = await getOrCreateSubscription(workspaceId);

  const updated = await prisma.subscription.update({
    where: { workspaceId },
    data: {
      plan,
      billingInterval,
      status: "ACTIVE",
      creditsBalance: PLAN_MONTHLY_CREDITS[plan],
      creditsUsedThisMonth: 0,
      creditsResetAt: startOfNextMonth(),
      currentPeriodStart: new Date(),
      currentPeriodEnd: startOfNextMonth(),
    },
    select: { plan: true, creditsBalance: true, billingInterval: true },
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "subscription.updated",
    targetType: "subscription",
    targetId: existing.id,
    metadata: { plan },
  });

  return {
    plan: updated.plan,
    creditsBalance: updated.creditsBalance,
    billingInterval: updated.billingInterval,
  };
}
