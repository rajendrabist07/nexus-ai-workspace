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
      "Priority RAG indexing & audit logs",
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
      "Unlimited team collaboration",
      "Custom RBAC & SSO readiness",
      "Dedicated rate limits & SLA",
      "Full usage audit trail & export",
    ],
  },
} as const;

export type PlanTierId = keyof typeof PLAN_TIERS;
