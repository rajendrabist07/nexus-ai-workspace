import type { Subscription, UsageType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  PLAN_MONTHLY_CREDITS,
  CREDITS_PER_TOKEN,
  creditCost as computeCreditCost,
} from "@/constants/credits";

// Re-exported for server consumers. Keep the client bundle safe by importing
// these from `@/constants/credits` directly in client components.
export { PLAN_MONTHLY_CREDITS, CREDITS_PER_TOKEN };

/**
 * Credit & usage metering.
 *
 * Each workspace has a subscription with a monthly credit pool. AI calls
 * consume credits proportional to tokens; when the pool is exhausted the call
 * is rejected gracefully (429) rather than failing silently. Usage is also
 * written to an audit trail (`UsageLog`) for analytics and billing.
 */

export function creditCost(tokens: number): number {
  return computeCreditCost(tokens);
}

function startOfNextMonth(from: Date = new Date()): Date {
  const d = new Date(from);
  d.setMonth(d.getMonth() + 1);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

export { startOfNextMonth };

/** Fetch the workspace subscription, creating a FREE one if it doesn't exist. */
export async function getOrCreateSubscription(workspaceId: string): Promise<Subscription> {
  let subscription = await prisma.subscription.findUnique({
    where: { workspaceId },
  });

  if (subscription) return subscription;

  subscription = await prisma.subscription.create({
    data: {
      workspaceId,
      plan: "FREE",
      status: "ACTIVE",
      creditsBalance: PLAN_MONTHLY_CREDITS.FREE,
      creditsUsedThisMonth: 0,
      creditsResetAt: startOfNextMonth(),
    },
  });

  return subscription;
}

/**
 * If the monthly reset window has elapsed, replenish the credit pool and
 * zero the monthly counter. Mutates and returns the (possibly updated) row.
 */
export async function ensureMonthlyReset(
  subscription: Subscription,
): Promise<Subscription> {
  const now = new Date();
  const resetAt = subscription.creditsResetAt ?? startOfNextMonth();

  if (resetAt.getTime() <= now.getTime()) {
    return prisma.subscription.update({
      where: { workspaceId: subscription.workspaceId },
      data: {
        creditsBalance: PLAN_MONTHLY_CREDITS[subscription.plan],
        creditsUsedThisMonth: 0,
        creditsResetAt: startOfNextMonth(),
        currentPeriodStart: now,
        currentPeriodEnd: startOfNextMonth(),
      },
    });
  }

  return subscription;
}

export interface ConsumeResult {
  allowed: true;
  balance: number;
  credits: number;
  tokens: number;
}

/**
 * Attempt to consume credits for a completed AI call.
 *
 * Throws `AppError.quotaExceeded` (429) when the workspace is out of credits.
 * On success, deducts credits, increments the monthly counter, and records a
 * usage-log entry.
 */
export async function consumeCredits(
  workspaceId: string,
  userId: string,
  tokens: number,
  type: UsageType,
  model: string,
): Promise<ConsumeResult> {
  const subscription = await ensureMonthlyReset(
    await getOrCreateSubscription(workspaceId),
  );

  const cost = creditCost(tokens);

  if (subscription.creditsBalance < cost) {
    throw AppError.quotaExceeded();
  }

  const updated = await prisma.subscription.update({
    where: { workspaceId },
    data: {
      creditsBalance: { decrement: cost },
      creditsUsedThisMonth: { increment: cost },
    },
  });

  await prisma.usageLog.create({
    data: {
      workspaceId,
      userId,
      type,
      model,
      tokens,
      credits: cost,
    },
  });

  logger.info("AI credits consumed", {
    workspaceId,
    userId,
    type,
    tokens,
    credits: cost,
    balance: updated.creditsBalance,
  });

  return { allowed: true, balance: updated.creditsBalance, credits: cost, tokens };
}

/** Current credit balance for a workspace (0 if none). */
export async function getCreditBalance(workspaceId: string): Promise<{
  balance: number;
  usedThisMonth: number;
  plan: Subscription["plan"];
  resetsAt: Date | null;
}> {
  const subscription = await getOrCreateSubscription(workspaceId);
  await ensureMonthlyReset(subscription);
  const fresh = await prisma.subscription.findUnique({ where: { workspaceId } });
  return {
    balance: fresh?.creditsBalance ?? 0,
    usedThisMonth: fresh?.creditsUsedThisMonth ?? 0,
    plan: fresh?.plan ?? "FREE",
    resetsAt: fresh?.creditsResetAt ?? null,
  };
}

export interface UsageStats {
  totalTokens: number;
  totalCredits: number;
  byType: Array<{ type: UsageType; tokens: number; credits: number; count: number }>;
  daily: Array<{ date: string; tokens: number; credits: number }>;
  topModels: Array<{ model: string; tokens: number }>;
}

/** Aggregate usage statistics for the dashboard. */
export async function getUsageStats(workspaceId: string, days = 30): Promise<UsageStats> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [logs, byType] = await Promise.all([
    prisma.usageLog.findMany({
      where: { workspaceId, createdAt: { gte: since } },
      select: { type: true, model: true, tokens: true, credits: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.usageLog.groupBy({
      by: ["type"],
      where: { workspaceId, createdAt: { gte: since } },
      _sum: { tokens: true, credits: true },
      _count: { _all: true },
    }),
  ]);

  const totalTokens = logs.reduce((sum, l) => sum + l.tokens, 0);
  const totalCredits = logs.reduce((sum, l) => sum + l.credits, 0);

  const dailyMap = new Map<string, { tokens: number; credits: number }>();
  const modelMap = new Map<string, number>();
  for (const log of logs) {
    const day = log.createdAt.toISOString().slice(0, 10);
    const entry = dailyMap.get(day) ?? { tokens: 0, credits: 0 };
    entry.tokens += log.tokens;
    entry.credits += log.credits;
    dailyMap.set(day, entry);

    const model = log.model ?? "unknown";
    modelMap.set(model, (modelMap.get(model) ?? 0) + log.tokens);
  }

  const daily = Array.from(dailyMap.entries())
    .map(([date, v]) => ({ date, tokens: v.tokens, credits: v.credits }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const topModels = Array.from(modelMap.entries())
    .map(([model, tokens]) => ({ model, tokens }))
    .sort((a, b) => b.tokens - a.tokens);

  return {
    totalTokens,
    totalCredits,
    byType: byType.map((g) => ({
      type: g.type,
      tokens: g._sum.tokens ?? 0,
      credits: g._sum.credits ?? 0,
      count: g._count._all,
    })),
    daily,
    topModels,
  };
}
