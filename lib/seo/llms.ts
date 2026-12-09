import { siteConfig } from "@/config/site";
import { PLAN_TIERS } from "@/constants/plans";

export function buildLlmsSummary(): string {
  const baseUrl = siteConfig.url.replace(/\/$/, "");
  return [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `- Canonical URL: ${baseUrl}/`,
    `- Full Documentation Index: ${baseUrl}/llms-full.txt`,
    `- Sitemap: ${baseUrl}/sitemap.xml`,
    `- Source Repository: ${siteConfig.githubUrl}`,
    `- Author: ${siteConfig.creator}`,
    "",
    "## Core Capabilities",
    "- **Universal Context Ingestion:** Multimodal vision/OCR (PNG, JPG, WEBP, GIF), chunked PDF/DOCX extraction, CSV/JSON, and raw codebases.",
    "- **Context-Aware @Resolution:** Tag `@doc` or `@task` in AI Copilot to inject full committed text and saved AI artifacts with zero-hallucination citations.",
    "- **Atomic Artifact Generation:** Intent-classified deliverable outputs (severity-ranked audits, specs, refactored diffs) exportable to PDF, Markdown, Raw Code, or Smart Docs.",
    "- **Autonomous Kanban Orchestration:** Convert high-level goals into prioritized Kanban tasks with effort estimates and drag-and-drop persistence.",
    "- **Enterprise Resource Governance:** Sandbox Evaluator Pass (24h auto-replenishment + manual reset), calibrated model credit rates, and multi-tenant RBAC (`OWNER > ADMIN > MEMBER > VIEWER`).",
    "",
    "## Public Routes",
    `- [Landing & Architecture Proof](${baseUrl}/): Product overview, interactive playground, pricing, and FAQs.`,
    `- [One-Click Demo / Sign In](${baseUrl}/login): Email/password login and isolated Recruiter Evaluator demo access.`,
    `- [Create Free Workspace](${baseUrl}/register): Register and auto-provision an isolated tenant workspace.`,
    `- [Full LLM Reference](${baseUrl}/llms-full.txt): Detailed technical architecture, security model, and tier specifications.`,
  ].join("\n");
}

export function buildLlmsFull(): string {
  const baseUrl = siteConfig.url.replace(/\/$/, "");
  const tierLines = Object.values(PLAN_TIERS).map(
    (t) =>
      `- **${t.name} ($${t.monthlyPriceUsd}/mo):** ${t.monthlyCredits.toLocaleString()} credits/mo, up to ${t.maxMembers} members, ${t.maxWorkspaces} workspaces — ${t.features.join("; ")}.`,
  );

  return [
    buildLlmsSummary(),
    "",
    "## Technical Architecture",
    "- **Framework:** Next.js 16 App Router (React 19, TypeScript, Tailwind CSS v4).",
    "- **Database & ORM:** PostgreSQL (Supabase) with Prisma ORM, composite `{ id, workspaceId }` tenant scoping, and PostgreSQL Row-Level Security (`SET LOCAL app.workspace_id`).",
    "- **Authentication:** Better Auth with Prisma adapter, secure HTTP-only session cookies, and isolated one-click demo provisioning (`POST /api/auth/demo`).",
    "- **AI Routing & Safety:** Primary Gemini 2.5 Flash / OpenAI GPT-4o Mini routing with bounded retries, AbortController streaming cancellation, Zod schema validation, and deterministic demo fallback.",
    "- **Prompt Injection Defense:** Workspace records and uploaded attachments are wrapped in `<workspace_context>` and `<untrusted_attachments>` data boundaries; citations are verified against retrieved IDs.",
    "",
    "## Plan Tiers & Sandbox Governance",
    ...tierLines,
    "",
    "## Public Endpoints",
    `- \`GET ${baseUrl}/api/health\`: Service & database readiness probe.`,
    `- \`GET ${baseUrl}/sitemap.xml\`: Dynamic XML sitemap including public shared Smart Docs.`,
    `- \`GET ${baseUrl}/robots.txt\`: Crawler & AI bot directives.`,
  ].join("\n");
}
