import { siteConfig } from "@/config/site";

export const MARKETING_FAQS = [
  {
    q: "Does Nexus AI Workspace work without paid OpenAI or Gemini API keys?",
    a: "Yes. Nexus includes a built-in deterministic streaming AI engine and Sandbox Evaluator Pass so Copilot, Smart Docs, Task Breakdown, and Workflow Studio work out-of-the-box for evaluation. Add OPENAI_API_KEY or GEMINI_API_KEY anytime to route to live models.",
  },
  {
    q: "How is multi-tenant data isolation enforced?",
    a: "Every route handler and Server Action authenticates the session, calls requireWorkspaceRole(userId, workspaceId, minRole) against Membership, and scopes all Prisma queries by composite { id, workspaceId } keys plus PostgreSQL Row-Level Security.",
  },
  {
    q: "How are AI credits metered and replenished?",
    a: "Each workspace has a dedicated Subscription record and immutable UsageLog/CreditLedger audit trail. Free workspaces receive a Sandbox Evaluator Pass with 24-hour auto-replenishment and a manual Reset Demo Quota control.",
  },
] as const;

export function buildLandingJsonLdGraph() {
  const baseUrl = siteConfig.url.replace(/\/$/, "");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${baseUrl}/#creator`,
        name: siteConfig.creator,
        url: siteConfig.githubUrl,
        sameAs: [siteConfig.githubUrl],
      },
      {
        "@type": "Organization",
        "@id": `${baseUrl}/#organization`,
        name: siteConfig.name,
        url: `${baseUrl}/`,
        logo: {
          "@type": "ImageObject",
          url: `${baseUrl}/icon.svg`,
        },
        founder: { "@id": `${baseUrl}/#creator` },
        sameAs: [siteConfig.githubUrl],
      },
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        name: siteConfig.name,
        url: `${baseUrl}/`,
        description: siteConfig.description,
        publisher: { "@id": `${baseUrl}/#organization` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${baseUrl}/#software`,
        name: siteConfig.name,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: siteConfig.description,
        url: `${baseUrl}/`,
        publisher: { "@id": `${baseUrl}/#organization` },
        featureList: [
          "Universal Context Ingestion (Vision OCR, PDF, DOCX, CSV, JSON, Code)",
          "Context-Aware @doc and @task Copilot Resolution",
          "Atomic PDF, Markdown, and Code Deliverable Generation",
          "Autonomous Kanban Task Orchestration",
          "Multi-Tenant RBAC & PostgreSQL Row-Level Security",
          "Sandbox Evaluator Pass with 24h Auto-Replenishment",
        ],
        offers: {
          "@type": "Offer",
          name: "Sandbox Evaluator Pass",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${baseUrl}/#faq`,
        mainEntity: MARKETING_FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${baseUrl}/#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${baseUrl}/`,
          },
        ],
      },
    ],
  };
}
