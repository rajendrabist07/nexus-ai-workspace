import { prisma } from "@/lib/prisma/client";
import { PLAN_TIERS, type PlanTierId } from "@/constants/plans";
import { logger } from "@/lib/logger";
import { AppError } from "@/lib/errors";
import { MESSAGES } from "@/constants/messages";
import { requireWorkspaceRole } from "@/services/authz.service";

export async function ensureSubscription(workspaceId: string) {
  const periodStart = new Date();
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${workspaceId}, true)
    `;

    return tx.subscription.upsert({
      where: { workspaceId },
      update: {},
      create: {
        workspaceId,
        tier: "FREE",
        status: "ACTIVE",
        monthlyCredits: PLAN_TIERS.FREE.monthlyCredits,
        creditsUsed: 0,
        periodStart,
        periodEnd,
      },
    });
  });
}

export async function reserveCredits(params: {
  workspaceId: string;
  userId: string;
  action: string;
  model: string;
  credits: number;
}) {
  if (params.credits <= 0) {
    throw new AppError("VALIDATION_ERROR", 400, "Credit cost must be positive.");
  }

  await ensureSubscription(params.workspaceId);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${params.workspaceId}, true)
    `;

    // 24-hour Sandbox Evaluator Pass replenishment for FREE tier
    const subSnapshot = await tx.subscription.findUnique({
      where: { workspaceId: params.workspaceId },
    });
    const is24hElapsed =
      subSnapshot &&
      subSnapshot.tier === "FREE" &&
      subSnapshot.creditsUsed > 0 &&
      subSnapshot.updatedAt instanceof Date &&
      Date.now() - subSnapshot.updatedAt.getTime() >= 24 * 60 * 60 * 1000;

    if (subSnapshot && (subSnapshot.periodEnd <= new Date() || is24hElapsed)) {
      const nextStart = new Date();
      const nextEnd = new Date(nextStart);
      nextEnd.setMonth(nextEnd.getMonth() + 1);
      await tx.subscription.update({
        where: { workspaceId: params.workspaceId },
        data: {
          creditsUsed: 0,
          ...(subSnapshot.periodEnd <= new Date()
            ? { periodStart: nextStart, periodEnd: nextEnd }
            : {}),
        },
      });
      await tx.creditLedger?.create?.({
        data: {
          workspaceId: params.workspaceId,
          userId: params.userId,
          entryType: "GRANT",
          amount: subSnapshot.monthlyCredits,
          balanceAfter: subSnapshot.monthlyCredits,
          reason: is24hElapsed
            ? "24h Sandbox Evaluator Pass replenishment"
            : "Monthly quota rollover",
        },
      });
    }

    const updatedRows = await tx.$executeRaw`
      UPDATE "Subscription"
      SET "creditsUsed" = "creditsUsed" + ${params.credits}, "updatedAt" = NOW()
      WHERE "workspaceId" = ${params.workspaceId}
        AND "creditsUsed" + ${params.credits} <= "monthlyCredits"
    `;

    if (updatedRows !== 1) {
      throw new AppError("QUOTA_EXCEEDED", 402, MESSAGES.AI.QUOTA_EXCEEDED);
    }

    const updatedSub = await tx.subscription.findUnique({
      where: { workspaceId: params.workspaceId },
    });
    const balanceAfter = Math.max(
      0,
      (updatedSub?.monthlyCredits ?? 0) - (updatedSub?.creditsUsed ?? 0),
    );

    const usageLog = await tx.usageLog.create({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        action: params.action,
        model: params.model,
        tokens: 0,
        credits: params.credits,
        status: "RESERVED",
      },
    });

    await tx.creditLedger?.create?.({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        usageLogId: usageLog.id,
        entryType: "SPEND",
        amount: -params.credits,
        balanceAfter,
        reason: params.action,
      },
    });

    return usageLog;
  });
}

export async function finalizeCredits(params: {
  workspaceId: string;
  usageLogId: string;
  model: string;
  tokens: number;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${params.workspaceId}, true)
    `;
    return tx.usageLog.updateMany({
      where: {
        id: params.usageLogId,
        workspaceId: params.workspaceId,
        status: "RESERVED",
      },
      data: {
        model: params.model,
        tokens: params.tokens,
        status: "COMPLETED",
      },
    });
  });
}

export async function refundCredits(params: {
  workspaceId: string;
  usageLogId: string;
  credits?: number;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${params.workspaceId}, true)
    `;

    const claimed = await tx.usageLog.updateMany({
      where: {
        id: params.usageLogId,
        workspaceId: params.workspaceId,
        status: "RESERVED",
      },
      data: { status: "REFUNDED" },
    });

    if (claimed.count !== 1) {
      return null;
    }

    const log = await tx.usageLog.findFirst({
      where: { id: params.usageLogId, workspaceId: params.workspaceId },
    });
    const refundAmount = log?.credits ?? params.credits ?? 0;

    if (refundAmount > 0) {
      await tx.$executeRaw`
        UPDATE "Subscription"
        SET "creditsUsed" = GREATEST(0, "creditsUsed" - ${refundAmount}), "updatedAt" = NOW()
        WHERE "workspaceId" = ${params.workspaceId}
      `;

      const updatedSub = await tx.subscription.findUnique({
        where: { workspaceId: params.workspaceId },
      });
      const balanceAfter = Math.max(
        0,
        (updatedSub?.monthlyCredits ?? 0) - (updatedSub?.creditsUsed ?? 0),
      );

      await tx.creditLedger?.create?.({
        data: {
          workspaceId: params.workspaceId,
          userId: log?.userId ?? "system",
          usageLogId: params.usageLogId,
          entryType: "REFUND",
          amount: refundAmount,
          balanceAfter,
          reason: `Refund: ${log?.action ?? "AI_ERROR"}`,
        },
      });
    }

    return log;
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
  const reserved = await reserveCredits({
    workspaceId: params.workspaceId,
    userId: params.userId,
    action: params.action,
    model: params.model,
    credits: params.credits,
  });

  await finalizeCredits({
    workspaceId: params.workspaceId,
    usageLogId: reserved.id,
    model: params.model,
    tokens: params.tokens,
  });

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${params.workspaceId}, true)
    `;
    return tx.subscription.findUnique({
      where: { workspaceId: params.workspaceId },
    });
  });
}

export async function upgradeWorkspacePlan(
  workspaceId: string,
  tier: PlanTierId,
  actorUserId?: string,
) {
  if (actorUserId) {
    await requireWorkspaceRole(actorUserId, workspaceId, "OWNER");
  }

  const plan = PLAN_TIERS[tier];
  await ensureSubscription(workspaceId);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${workspaceId}, true)
    `;

    const updated = await tx.subscription.update({
      where: { workspaceId },
      data: {
        tier,
        monthlyCredits: plan.monthlyCredits,
        status: "ACTIVE",
      },
    });

    const balanceAfter = Math.max(
      0,
      updated.monthlyCredits - updated.creditsUsed,
    );

    await tx.creditLedger?.create?.({
      data: {
        workspaceId,
        userId: actorUserId ?? "webhook",
        entryType: "GRANT",
        amount: plan.monthlyCredits,
        balanceAfter,
        reason: `Plan switched to ${plan.name}`,
      },
    });

    return updated;
  });
}

export async function resetSandboxUsage(
  workspaceId: string,
  actorUserId: string,
) {
  await requireWorkspaceRole(actorUserId, workspaceId, "MEMBER");
  await ensureSubscription(workspaceId);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.workspace_id', ${workspaceId}, true)
    `;

    const updated = await tx.subscription.update({
      where: { workspaceId },
      data: { creditsUsed: 0 },
    });

    await tx.creditLedger?.create?.({
      data: {
        workspaceId,
        userId: actorUserId,
        entryType: "GRANT",
        amount: updated.monthlyCredits,
        balanceAfter: updated.monthlyCredits,
        reason: "Manual Sandbox Evaluator Pass reset",
      },
    });

    return updated;
  });
}

export async function getBillingSummary(
  workspaceId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "VIEWER");
  }
  try {
    const subscription = await ensureSubscription(workspaceId);
    const logs = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT set_config('app.workspace_id', ${workspaceId}, true)
      `;
      return tx.usageLog.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          user: { select: { name: true, email: true } },
        },
      });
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
