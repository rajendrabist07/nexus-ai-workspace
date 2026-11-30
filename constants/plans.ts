import { PLAN_MONTHLY_CREDITS } from "@/lib/ai/usage";
import type { PlanTier } from "@prisma/client";

/** Public plan catalog used by the billing route and the billing UI. */
export interface PlanCatalogEntry {
  id: PlanTier;
  name: string;
  priceMonthly: number | null;
  priceYearly: number | null;
  credits: number;
  description: string;
  features: string[];
}

export const PLANS: PlanCatalogEntry[] = [
  {
    id: "FREE",
    name: "Free",
    priceMonthly: 0,
    priceYearly: 0,
    credits: PLAN_MONTHLY_CREDITS.FREE,
    description: "For individuals getting started with Nexus.",
    features: [
      "100k AI credits / month",
      "Smart Docs & Tasks",
      "Community support",
    ],
  },
  {
    id: "PRO",
    name: "Pro",
    priceMonthly: 20,
    priceYearly: 192,
    credits: PLAN_MONTHLY_CREDITS.PRO,
    description: "For growing teams that need more AI power.",
    features: [
      "1M AI credits / month",
      "Unlimited documents & projects",
      "Workflow automations",
      "Priority support",
    ],
  },
  {
    id: "ENTERPRISE",
    name: "Enterprise",
    priceMonthly: null,
    priceYearly: null,
    credits: PLAN_MONTHLY_CREDITS.ENTERPRISE,
    description: "For organizations with advanced needs.",
    features: [
      "10M AI credits / month",
      "SSO & advanced security",
      "Dedicated infrastructure",
      "Custom contracts & SLAs",
    ],
  },
];
