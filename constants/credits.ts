import type { PlanTier } from "@prisma/client";

/** Monthly AI credit allowance per plan. */
export const PLAN_MONTHLY_CREDITS: Record<PlanTier, number> = {
  FREE: 100_000,
  PRO: 1_000_000,
  ENTERPRISE: 10_000_000,
};

/** Credits charged per token (1 credit ≈ 100 tokens). */
export const CREDITS_PER_TOKEN = 0.01;

/** Credit cost for a given token count. */
export function creditCost(tokens: number): number {
  return Math.ceil(tokens * CREDITS_PER_TOKEN);
}
