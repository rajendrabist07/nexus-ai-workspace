import { z } from "zod";

export const PLAN_TIERS = ["FREE", "PRO", "ENTERPRISE"] as const;
export const BILLING_INTERVALS = ["MONTHLY", "YEARLY"] as const;

export const selectPlanSchema = z.object({
  plan: z.enum(PLAN_TIERS),
  billingInterval: z.enum(BILLING_INTERVALS).default("MONTHLY"),
});

export const usageQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export type SelectPlanInput = z.infer<typeof selectPlanSchema>;
export type UsageQueryInput = z.infer<typeof usageQuerySchema>;
