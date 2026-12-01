export const siteConfig = {
  name: "Nexus AI Workspace",
  shortName: "Nexus AI",
  description:
    "Unified AI-powered collaborative workspace combining smart documents, autonomous task orchestration, context-aware AI copilot, and prompt workflows.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  ogImage: "/opengraph-image",
  creator: "Rajendra Bist",
  keywords: [
    "AI Workspace",
    "Collaborative Docs",
    "AI Task Management",
    "Context-Aware Copilot",
    "Prompt Workflows",
    "Multi-Tenant SaaS",
  ],
} as const;

export type SiteConfig = typeof siteConfig;
