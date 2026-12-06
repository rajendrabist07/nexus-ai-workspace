export const PLAN_TIERS = {
  FREE: {
    id: "FREE",
    name: "Starter",
    monthlyPriceUsd: 0,
    monthlyCredits: 250,
    maxMembers: 3,
    maxWorkspaces: 2,
    features: [
      "250 AI credits / month",
      "Up to 3 team members",
      "Smart Docs & Kanban Board",
      "Context-aware AI Copilot",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    monthlyPriceUsd: 24,
    monthlyCredits: 5000,
    maxMembers: 25,
    maxWorkspaces: 10,
    features: [
      "5,000 AI credits / month",
      "Up to 25 team members",
      "Custom Workflow Studio chains",
      "Multi-model routing (GPT-4o & Gemini)",
      "Append-only credit & usage audit trail",
    ],
  },
  ENTERPRISE: {
    id: "ENTERPRISE",
    name: "Enterprise",
    monthlyPriceUsd: 99,
    monthlyCredits: 50000,
    maxMembers: 500,
    maxWorkspaces: 100,
    features: [
      "50,000 AI credits / month",
      "Dedicated VPC & PrivateLink isolation",
      "Custom SLA (99.99% Uptime) & SOC2 Readiness",
      "RBAC roles (OWNER > ADMIN > MEMBER > VIEWER)",
      "Per-user & per-workspace rate limits",
    ],
  },
} as const;

export type PlanTierId = keyof typeof PLAN_TIERS;

export const MODEL_CREDIT_RATES: Record<
  string,
  { baseCredits: number; label: string }
> = {
  "gemini-2.5-flash": { baseCredits: 1, label: "Gemini 2.5 Flash" },
  "nexus-reasoner-1": { baseCredits: 2, label: "Nexus Reasoner" },
  "gpt-4o-mini": { baseCredits: 1, label: "GPT-4o Mini" },
  "gpt-4o": { baseCredits: 3, label: "GPT-4o" },
};

export function calculateChatCreditCost(
  model: string,
  attachmentChars: number,
  imageCount = 0,
): number {
  const base = MODEL_CREDIT_RATES[model]?.baseCredits ?? 1;
  const textSurcharge = Math.min(2, Math.floor(attachmentChars / 25_000));
  const visionSurcharge = Math.min(2, imageCount);
  return base + textSurcharge + visionSurcharge;
}
