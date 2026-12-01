import { prisma } from "@/lib/prisma/client";
import { PLAN_TIERS, type PlanTierId } from "@/constants/plans";
import { logger } from "@/lib/logger";

export async function ensureSubscription(workspaceId: string) {
  const existing = await prisma.subscription.findUnique({
    where: { workspaceId },
  });
  if (existing) return existing;

  const periodStart = new Date();
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  return prisma.subscription.create({
    data: {
      workspaceId,
      tier: "FREE",
      status: "ACTIVE",
      monthlyCredits: PLAN_TIERS.FREE.monthlyCredits,
      creditsUsed: 0,
      periodStart,
      periodEnd,
    },
  });
}

export async function checkAndConsumeCredits(params: {
  workspaceId: string;
  userId: string;
  action: string;
  model: string;
  tokens: number;
  credits: number;
}) {
  const sub = await ensureSubscription(params.workspaceId);
  if (sub.creditsUsed + params.credits > sub.monthlyCredits) {
    throw new Error("QUOTA_EXCEEDED");
  }

  const [updated] = await prisma.$transaction([
    prisma.subscription.update({
      where: { id: sub.id },
      data: { creditsUsed: { increment: params.credits } },
    }),
    prisma.usageLog.create({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        action: params.action,
        model: params.model,
        tokens: params.tokens,
        credits: params.credits,
      },
    }),
  ]);

  return updated;
}

export async function upgradeWorkspacePlan(
  workspaceId: string,
  tier: PlanTierId,
) {
  const plan = PLAN_TIERS[tier];
  const sub = await ensureSubscription(workspaceId);

  return prisma.subscription.update({
    where: { id: sub.id },
    data: {
      tier,
      monthlyCredits: plan.monthlyCredits,
      status: "ACTIVE",
    },
  });
}

export async function getBillingSummary(workspaceId: string) {
  try {
    const subscription = await ensureSubscription(workspaceId);
    const logs = await prisma.usageLog.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        user: { select: { name: true, email: true } },
      },
    });
    return { subscription, logs };
  } catch (error) {
    logger.warn("Failed to load billing summary", "billing.service", {
      error: String(error),
    });
    return {
      subscription: {
        tier: "FREE" as const,
        status: "ACTIVE",
        monthlyCredits: PLAN_TIERS.FREE.monthlyCredits,
        creditsUsed: 0,
      },
      logs: [],
    };
  }
}
