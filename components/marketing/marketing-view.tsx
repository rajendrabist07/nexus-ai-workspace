import Link from "next/link";
import { ArrowRight, Check, Minus, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { marketingNav } from "@/config/navigation";
import { buildLandingJsonLdGraph } from "@/lib/seo/schema";
import { BrandLogo } from "@/components/shared/brand-logo";
import {
  FaqAccordion,
  FeatureBento,
  InteractivePlayground,
  PricingSection,
} from "@/components/marketing/interactive-demo";
import { DemoLoginButton } from "@/components/auth/demo-login-button";

const COMPARISON_ROWS = [
  {
    capability: "Shared tenant & RBAC boundary",
    fragmented: "Separate auth, roles, and seats across 3+ apps",
    nexus: "Single Membership + requireWorkspaceRole() gate",
  },
  {
    capability: "AI context grounding",
    fragmented: "Manual copy-paste into external chat tabs",
    nexus: "Server-fetched @doc / @task IDs in <workspace_context>",
  },
  {
    capability: "AI cost & quota enforcement",
    fragmented: "Per-seat flat fees with opaque rate limits",
    nexus: "Atomic reserveCredits() ledger + UsageLog audit trail",
  },
  {
    capability: "Execution to deliverables",
    fragmented: "Chat output stays trapped in thread history",
    nexus: "One-click PDF, Markdown & Code exports + Smart Docs & Kanban tasks",
  },
  {
    capability: "Multimodal & file workflows",
    fragmented: "Separate OCR tools, PDF parsers, and code reviewers",
    nexus: "Native Gemini Vision OCR + PDF/DOCX/Code analysis in one prompt",
  },
] as const;

function ArchitectureDiagrams() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Diagram 1: Tenant Isolation */}
      <div className="bg-card border-border flex flex-col justify-between rounded-xl border p-5">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-brand font-mono text-[11px] font-semibold uppercase">
              01 / Tenant Isolation
            </span>
            <span className="border-border bg-secondary rounded border px-1.5 py-0.5 font-mono text-[10px]">
              tests/security.integration.test.ts
            </span>
          </div>
          <h3 className="mt-2 text-sm font-semibold">
            Composite Boundary Enforcement
          </h3>
        </div>

        <svg
          viewBox="0 0 320 230"
          className="mt-4 w-full"
          role="img"
          aria-label="Tenant isolation flow from request to composite workspaceId query"
        >
          <rect
            x="16"
            y="8"
            width="288"
            height="42"
            rx="6"
            className="fill-secondary stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="26"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            Request + Session
          </text>
          <text
            x="160"
            y="41"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9px]"
          >
            lib/auth-session.ts :: getCurrentUser()
          </text>

          <line
            x1="160"
            y1="50"
            x2="160"
            y2="68"
            className="stroke-brand"
            strokeWidth="1.5"
          />

          <rect
            x="16"
            y="68"
            width="288"
            height="44"
            rx="6"
            className="fill-secondary stroke-brand"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="86"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            RBAC Gate (OWNER &gt; ADMIN &gt; MEMBER &gt; VIEWER)
          </text>
          <text
            x="160"
            y="102"
            textAnchor="middle"
            className="fill-brand font-mono text-[9px]"
          >
            services/authz.service.ts :: requireWorkspaceRole()
          </text>

          <line
            x1="160"
            y1="112"
            x2="160"
            y2="130"
            className="stroke-brand"
            strokeWidth="1.5"
          />

          <rect
            x="16"
            y="130"
            width="288"
            height="44"
            rx="6"
            className="fill-secondary stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="148"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            Scoped Query {"{ id, workspaceId }"}
          </text>
          <text
            x="160"
            y="164"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9px]"
          >
            services/document.service.ts :: updateDocument()
          </text>

          <line
            x1="160"
            y1="174"
            x2="160"
            y2="190"
            className="stroke-border"
            strokeWidth="1.5"
          />

          <rect
            x="56"
            y="190"
            width="208"
            height="30"
            rx="6"
            className="fill-background stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="209"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9.5px]"
          >
            Cross-tenant / VIEWER -&gt; 403 / 404
          </text>
        </svg>
      </div>

      {/* Diagram 2: Atomic Credit Ledger */}
      <div className="bg-card border-border flex flex-col justify-between rounded-xl border p-5">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-brand font-mono text-[11px] font-semibold uppercase">
              02 / Atomic Credit Ledger
            </span>
            <span className="border-border bg-secondary rounded border px-1.5 py-0.5 font-mono text-[10px]">
              tests/security.integration.test.ts
            </span>
          </div>
          <h3 className="mt-2 text-sm font-semibold">
            Zero-Overdraft Reservation &amp; Refund
          </h3>
        </div>

        <svg
          viewBox="0 0 320 230"
          className="mt-4 w-full"
          role="img"
          aria-label="Atomic credit reservation, AI stream, and idempotent refund flow"
        >
          <rect
            x="16"
            y="8"
            width="288"
            height="44"
            rx="6"
            className="fill-secondary stroke-brand"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="26"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            Conditional SQL UPDATE + RESERVED Row
          </text>
          <text
            x="160"
            y="42"
            textAnchor="middle"
            className="fill-brand font-mono text-[9px]"
          >
            services/billing.service.ts :: reserveCredits()
          </text>

          <line
            x1="160"
            y1="52"
            x2="160"
            y2="72"
            className="stroke-brand"
            strokeWidth="1.5"
          />

          <rect
            x="16"
            y="72"
            width="288"
            height="42"
            rx="6"
            className="fill-secondary stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="90"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            NDJSON Stream Execution
          </text>
          <text
            x="160"
            y="105"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9px]"
          >
            app/api/ai/chat/route.ts :: POST()
          </text>

          <line
            x1="96"
            y1="114"
            x2="84"
            y2="136"
            className="stroke-success"
            strokeWidth="1.5"
          />
          <line
            x1="224"
            y1="114"
            x2="236"
            y2="136"
            className="stroke-destructive"
            strokeWidth="1.5"
          />

          <rect
            x="16"
            y="136"
            width="136"
            height="44"
            rx="6"
            className="fill-secondary stroke-success"
            strokeWidth="1.2"
          />
          <text
            x="84"
            y="154"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            COMPLETED
          </text>
          <text
            x="84"
            y="169"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[8.5px]"
          >
            finalizeCredits()
          </text>

          <rect
            x="168"
            y="136"
            width="136"
            height="44"
            rx="6"
            className="fill-secondary stroke-destructive"
            strokeWidth="1.2"
          />
          <text
            x="236"
            y="154"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            REFUNDED
          </text>
          <text
            x="236"
            y="169"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[8.5px]"
          >
            refundCredits()
          </text>

          <rect
            x="32"
            y="192"
            width="256"
            height="28"
            rx="6"
            className="fill-background stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="210"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9.5px]"
          >
            UsageLog immutable audit row (idempotent)
          </text>
        </svg>
      </div>

      {/* Diagram 3: Grounded RAG */}
      <div className="bg-card border-border flex flex-col justify-between rounded-xl border p-5">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-brand font-mono text-[11px] font-semibold uppercase">
              03 / Grounded RAG
            </span>
            <span className="border-border bg-secondary rounded border px-1.5 py-0.5 font-mono text-[10px]">
              tests/core.test.ts
            </span>
          </div>
          <h3 className="mt-2 text-sm font-semibold">
            Server-Fetched Untrusted Context
          </h3>
        </div>

        <svg
          viewBox="0 0 320 230"
          className="mt-4 w-full"
          role="img"
          aria-label="Grounded RAG flow from client IDs to server-fetched delimited context and NDJSON citations"
        >
          <rect
            x="16"
            y="8"
            width="288"
            height="42"
            rx="6"
            className="fill-secondary stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="26"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            Client Sends Mention IDs Only
          </text>
          <text
            x="160"
            y="41"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9px]"
          >
            lib/validations/ai.ts :: aiChatRequestSchema
          </text>

          <line
            x1="160"
            y1="50"
            x2="160"
            y2="68"
            className="stroke-brand"
            strokeWidth="1.5"
          />

          <rect
            x="16"
            y="68"
            width="288"
            height="44"
            rx="6"
            className="fill-secondary stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="86"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            Workspace-Scoped Prisma Fetch
          </text>
          <text
            x="160"
            y="102"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9px]"
          >
            app/api/ai/chat/route.ts :: findFirst()
          </text>

          <line
            x1="160"
            y1="112"
            x2="160"
            y2="130"
            className="stroke-brand"
            strokeWidth="1.5"
          />

          <rect
            x="16"
            y="130"
            width="288"
            height="44"
            rx="6"
            className="fill-secondary stroke-brand"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="148"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10px] font-semibold"
          >
            Delimited &lt;workspace_context&gt; Boundary
          </text>
          <text
            x="160"
            y="164"
            textAnchor="middle"
            className="fill-brand font-mono text-[9px]"
          >
            lib/ai/prompts.ts :: buildCopilotSystemPrompt()
          </text>

          <line
            x1="160"
            y1="174"
            x2="160"
            y2="190"
            className="stroke-brand"
            strokeWidth="1.5"
          />

          <rect
            x="24"
            y="190"
            width="272"
            height="30"
            rx="6"
            className="fill-background stroke-border"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="209"
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9.5px]"
          >
            NDJSON meta.citations + token stream
          </text>
        </svg>
      </div>
    </div>
  );
}

export function MarketingView() {
  const jsonLd = buildLandingJsonLdGraph();

  return (
    <div className="bg-background text-foreground min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-border bg-background/90 sticky top-0 z-40 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {marketingNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-muted-foreground hover:text-foreground text-xs font-medium transition"
              >
                {item.title}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground px-3 py-1.5 text-xs font-medium"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="bg-brand text-brand-foreground rounded-lg px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-4 py-16 sm:px-6">
        <section className="bg-ledger-grid border-border bg-card/40 mx-auto flex max-w-4xl flex-col items-center rounded-xl border px-6 py-14 text-center sm:px-10">
          <span className="border-border bg-secondary text-brand inline-flex items-center gap-2 rounded-md border px-3 py-1 font-mono text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Universal Context Ingestion &amp; Multimodal Tokenization</span>
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
            Replace tool fatigue with an Enterprise{" "}
            <span className="text-brand">Multimodal AI Workspace</span>.
          </h1>

          <p className="text-muted-foreground mt-5 max-w-2xl text-base leading-relaxed sm:text-lg">
            Unify multimodal tokenization and universal context ingestion,
            leverage context-aware copilot resolution, deploy atomic artifact
            generation, and govern automated domain-driven workflows inside one
            tenant-isolated ecosystem.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/register"
              className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition hover:opacity-90"
            >
              <span>Launch Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <DemoLoginButton
              label="Live Demo Login"
              className="border-border bg-card hover:border-brand/60 hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-6 py-3 text-sm font-semibold transition disabled:opacity-60"
            />
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {[
              "Tenant-Isolated",
              "Zero-Hallucination Grounding",
              "Real-Time Sync",
            ].map((badge) => (
              <span
                key={badge}
                className="border-border/80 bg-secondary/60 text-muted-foreground rounded-full border px-3 py-1 font-mono text-[11px]"
              >
                {badge}
              </span>
            ))}
          </div>
        </section>

        <section id="architecture" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              60-Second Architecture Proof
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Every diagram node maps directly to enforced server modules and
              automated tests in this repository.
            </p>
          </div>
          <ArchitectureDiagrams />
        </section>

        <section id="comparison" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Why Nexus vs. Fragmented Tools
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              A sober look at what changes when Docs, Tasks, and AI share one
              PostgreSQL workspace boundary.
            </p>
          </div>

          <div className="bg-card border-border overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-border bg-secondary border-b">
                  <th className="px-4 py-3 font-semibold">Mechanism</th>
                  <th className="text-muted-foreground px-4 py-3 font-semibold">
                    Juggling Docs + Tasks + Chat
                  </th>
                  <th className="text-brand px-4 py-3 font-semibold">
                    Nexus Workspace Boundary
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability}>
                    <td className="px-4 py-3.5 font-medium">
                      {row.capability}
                    </td>
                    <td className="text-muted-foreground px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Minus className="h-3.5 w-3.5 shrink-0" />
                        {row.fragmented}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <Check className="text-success h-3.5 w-3.5 shrink-0" />
                        {row.nexus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="playground" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Interactive AI Playground
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Switch between Copilot, Task Orchestrator, and Workflow Studio.
            </p>
          </div>
          <InteractivePlayground />
        </section>

        <section id="features" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Engineered for Production Teams
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Every module shares a unified workspace context and RBAC security
              boundary.
            </p>
          </div>
          <FeatureBento />
        </section>

        <section id="pricing" className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Transparent SaaS Pricing
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Start free with 250 monthly AI credits and scale as your team
              grows.
            </p>
          </div>
          <PricingSection />
        </section>

        <section id="faq" className="space-y-6 pb-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>
          <FaqAccordion />
        </section>
      </main>

      <footer className="border-border border-t py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <BrandLogo />
            <p className="text-muted-foreground">
              Built by {siteConfig.creator} with Next.js App Router, Prisma, and
              Better Auth.
            </p>
          </div>
          <nav
            aria-label="Footer navigation"
            className="text-muted-foreground flex flex-wrap items-center justify-center gap-4"
          >
            <Link href="#features" className="hover:text-foreground transition">
              Features
            </Link>
            <Link href="#pricing" className="hover:text-foreground transition">
              Pricing
            </Link>
            <Link href="#faq" className="hover:text-foreground transition">
              FAQ
            </Link>
            <Link href="/login" className="hover:text-foreground transition">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-foreground transition">
              Get Started
            </Link>
            <a
              href="/llms.txt"
              className="hover:text-foreground font-mono transition"
            >
              llms.txt
            </a>
            <a
              href={siteConfig.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
