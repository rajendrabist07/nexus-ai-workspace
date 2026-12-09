export function resolveSiteUrl(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  const prodUrl = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodUrl) {
    return prodUrl.startsWith("http") ? prodUrl.replace(/\/$/, "") : `https://${prodUrl}`;
  }

  const vercelUrl = env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return vercelUrl.startsWith("http") ? vercelUrl.replace(/\/$/, "") : `https://${vercelUrl}`;
  }

  if (env.NODE_ENV === "production") {
    return "https://nexus-ai-workspace-iota.vercel.app";
  }

  return "http://localhost:3000";
}

export const siteConfig = {
  name: "Nexus AI Workspace",
  shortName: "Nexus AI",
  description:
    "Enterprise Multimodal AI Workspace unifying universal context ingestion, zero-hallucination @mention RAG copilot, atomic PDF artifact generation, autonomous Kanban orchestration, and multi-tenant RBAC.",
  url: resolveSiteUrl(),
  productionUrl: "https://nexus-ai-workspace-iota.vercel.app",
  githubUrl: "https://github.com/rajendrabist07/nexus-ai-workspace",
  ogImage: "/opengraph-image",
  creator: "Rajendra Bist",
  keywords: [
    "Enterprise Multimodal AI Workspace",
    "Universal Context Ingestion",
    "Context-Aware AI Copilot",
    "Zero-Hallucination RAG",
    "Smart Docs",
    "Autonomous Kanban Orchestration",
    "PDF Report Generation",
    "Multi-Tenant RBAC SaaS",
    "Prompt Workflow Studio",
  ],
} as const;

export type SiteConfig = typeof siteConfig;
