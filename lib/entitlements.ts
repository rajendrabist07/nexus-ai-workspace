import { PLAN_TIERS, type PlanTierId } from "@/constants/plans";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma/client";

export interface PlanEntitlements {
  tier: PlanTierId;
  name: string;
  monthlyCredits: number;
  maxMembers: number;
  maxWorkspaces: number;
  allowedModels: readonly string[];
  workflowChainsEnabled: boolean;
  billingEnabled: boolean;
}

export function isBillingEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getEntitlements(tier: PlanTierId | string): PlanEntitlements {
  const key: PlanTierId =
    tier === "PRO" || tier === "ENTERPRISE" ? tier : "FREE";
  const plan = PLAN_TIERS[key];

  return {
    tier: key,
    name: plan.name,
    monthlyCredits: plan.monthlyCredits,
    maxMembers: plan.maxMembers,
    maxWorkspaces: plan.maxWorkspaces,
    allowedModels:
      key === "FREE"
        ? ["nexus-reasoner-1", "gemini-2.5-flash"]
        : ["nexus-reasoner-1", "gemini-2.5-flash", "gpt-4o-mini", "gpt-4o"],
    workflowChainsEnabled: true,
    billingEnabled: isBillingEnabled(),
  };
}

export async function assertCanCreateWorkspace(userId: string) {
  const ownedCount = await prisma.membership.count({
    where: { userId, role: "OWNER" },
  });

  // Use highest tier across owned workspaces (or FREE baseline)
  const subs = await prisma.subscription.findMany({
    where: {
      workspace: {
        memberships: { some: { userId, role: "OWNER" } },
      },
    },
    select: { tier: true },
  });
  const highestTier: PlanTierId = subs.some((s) => s.tier === "ENTERPRISE")
    ? "ENTERPRISE"
    : subs.some((s) => s.tier === "PRO")
      ? "PRO"
      : "FREE";

  const ent = getEntitlements(highestTier);
  if (ownedCount >= ent.maxWorkspaces) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      403,
      `${ent.name} plan allows up to ${ent.maxWorkspaces} owned workspaces.`,
    );
  }
}

export async function assertCanAddMember(workspaceId: string) {
  const [sub, memberCount, pendingInvites] = await Promise.all([
    prisma.subscription.findUnique({
      where: { workspaceId },
      select: { tier: true },
    }),
    prisma.membership.count({ where: { workspaceId } }),
    prisma.workspaceInvite.count({ where: { workspaceId, acceptedAt: null } }),
  ]);

  const ent = getEntitlements(sub?.tier ?? "FREE");
  if (memberCount + pendingInvites >= ent.maxMembers) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      403,
      `${ent.name} plan allows up to ${ent.maxMembers} seats (members + pending invites).`,
    );
  }
}
