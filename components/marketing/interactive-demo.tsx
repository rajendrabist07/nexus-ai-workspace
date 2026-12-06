"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  CheckSquare,
  ChevronDown,
  FileText,
  Sparkles,
  Workflow,
} from "lucide-react";
import { PLAN_TIERS, type PlanTierId } from "@/constants/plans";

const PLAYGROUND_MODES = {
  copilot: {
    label: "Multimodal Copilot (@RAG)",
    prompt:
      "Review @Q4-Launch-Spec + attached architecture-diagram.png & route.ts -> Export PDF audit.",
    output:
      "Grounded against [1] Q4 Launch Spec + Vision OCR:\n• Extracted 3 diagram bottlenecks & 2 auth edge cases\n• Severity-ranked findings + refactored TypeScript diff ready\n• Exported via one-click PDF Report & saved to Smart Docs",
  },
  tasks: {
    label: "Task Orchestrator",
    prompt: "Goal: Ship multi-tenant RBAC and team invites.",
    output:
      "Generated 4 prioritized tasks:\n1. [HIGH] Define OWNER/ADMIN/MEMBER/VIEWER matrix (2h)\n2. [URGENT] Build WorkspaceInvite token endpoint (4h)\n3. [MEDIUM] Add Team & Billing RBAC UI (3.5h)\n4. [HIGH] Verify IDOR authorization tests (2h)",
  },
  workflow: {
    label: "Workflow Studio",
    prompt: "Chain: Meeting Notes -> PRD + Tasks + Follow-up",
    output:
      "Executed 3-step chain:\n1. Extracted 4 product decisions\n2. Drafted Smart Doc v1 in Nexus Core\n3. Queued follow-up summary for stakeholders",
  },
} as const;

const FAQS = [
  {
    q: "Does Nexus AI Workspace work without paid OpenAI or Gemini API keys?",
    a: "Yes. Nexus includes a built-in deterministic streaming AI engine so Copilot, Smart Docs, Task Breakdown, and Workflow Studio work out-of-the-box for local development and evaluation. Add OPENAI_API_KEY or GEMINI_API_KEY anytime to route to live models.",
  },
  {
    q: "How is multi-tenant data isolation enforced?",
    a: "Every route handler and Server Action authenticates the session, calls requireWorkspaceRole(userId, workspaceId, minRole) against Membership, and scopes all Prisma queries by composite { id, workspaceId } keys. Cross-tenant isolation, VIEWER read-only enforcement, and concurrent credit deduction are verified in tests/security.integration.test.ts.",
  },
  {
    q: "How are AI credits metered?",
    a: "Each workspace has a dedicated Subscription record with monthly credit limits (250 on Starter, 5,000 on Pro, 50,000 on Enterprise) and an immutable UsageLog audit trail.",
  },
];

export function InteractivePlayground() {
  const [mode, setMode] = useState<keyof typeof PLAYGROUND_MODES>("copilot");
  const current = PLAYGROUND_MODES[mode];

  return (
    <div className="bg-card border-border overflow-hidden rounded-xl border">
      <div className="border-border bg-secondary flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          {(
            [
              ["copilot", Bot],
              ["tasks", CheckSquare],
              ["workflow", Workflow],
            ] as const
          ).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                mode === key
                  ? "bg-brand text-brand-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{PLAYGROUND_MODES[key].label}</span>
            </button>
          ))}
        </div>
        <span className="text-muted-foreground inline-flex items-center gap-1 font-mono text-[11px]">
          <Sparkles className="text-brand h-3 w-3" />
          Simulated preview
        </span>
      </div>

      <div className="grid grid-cols-1 divide-y md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="p-6">
          <p className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
            Input Context
          </p>
          <div className="bg-secondary border-border mt-3 rounded-lg border p-4 font-mono text-xs leading-relaxed">
            {current.prompt}
          </div>
        </div>
        <div className="p-6">
          <p className="text-brand text-[11px] font-semibold tracking-wider uppercase">
            Structured Output
          </p>
          <pre className="bg-background border-border mt-3 rounded-lg border p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {current.output}
          </pre>
        </div>
      </div>
    </div>
  );
}

export function PricingSection() {
  const [seats, setSeats] = useState(5);

  return (
    <div className="space-y-8">
      <div className="bg-card border-border mx-auto flex max-w-md flex-col items-center rounded-xl border p-4 text-center">
        <label
          htmlFor="seat-slider"
          className="text-muted-foreground text-xs font-medium"
        >
          Team Size Estimator: <strong className="text-foreground">{seats} seats</strong>
        </label>
        <input
          id="seat-slider"
          type="range"
          min={1}
          max={50}
          value={seats}
          onChange={(e) => setSeats(Number(e.target.value))}
          className="mt-2 w-full accent-[var(--brand)]"
        />
        <p className="text-muted-foreground mt-1.5 text-[11px]">
          Formula: Base plan + $4/seat above 5 seats (Starter stays $0 up to 3 seats)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {(Object.keys(PLAN_TIERS) as PlanTierId[]).map((key) => {
          const plan = PLAN_TIERS[key];
          const recommended = key === "PRO";
          const totalEstimate =
            plan.monthlyPriceUsd === 0
              ? 0
              : plan.monthlyPriceUsd + Math.max(0, seats - 5) * 4;

          return (
            <div
              key={key}
              className={`flex flex-col justify-between rounded-xl border p-6 ${
                recommended
                  ? "border-brand bg-card"
                  : "border-border bg-card"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">{plan.name}</h3>
                  {recommended && (
                    <span className="bg-brand text-brand-foreground rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="mt-4 font-mono text-3xl font-bold tabular-nums">
                  ${totalEstimate}
                  <span className="text-muted-foreground font-sans text-xs font-normal">
                    /mo est.
                  </span>
                </p>
                <ul className="mt-5 space-y-2.5">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="text-muted-foreground flex items-start gap-2 text-xs"
                    >
                      <Check className="text-success mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href="/register"
                className={`mt-6 block w-full rounded-lg py-2.5 text-center text-xs font-semibold transition ${
                  recommended
                    ? "bg-brand text-brand-foreground hover:opacity-90"
                    : "border-border bg-secondary hover:bg-accent border"
                }`}
              >
                Start with {plan.name}
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {FAQS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={item.q}
            className="bg-card border-border rounded-xl border"
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isOpen && (
              <div className="text-muted-foreground border-border border-t px-5 py-4 text-xs leading-relaxed">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function FeatureBento() {
  const features = [
    {
      title: "Universal Context Ingestion",
      desc: "Ingest arbitrary data structures—from structured technical specifications to unstructured visual streams and raw codebases—for deterministic semantic grounding and zero-hallucination reasoning.",
      badge: "Multimodal Tokenization",
      icon: Sparkles,
    },
    {
      title: "Context-Aware Resolution",
      desc: "Tag any domain entity directly within the Copilot interface to invoke granular, workspace-scoped retrievals that bypass lossy summarization limits.",
      badge: "Zero-Hallucination Grounding",
      icon: Bot,
    },
    {
      title: "Atomic Artifact Generation",
      desc: "Synthesize complex structural analysis into severity-ranked reports and refactored code diffs, exportable with one click into standardized, audit-ready PDF deliverables.",
      badge: "Audit-Ready PDFs",
      icon: FileText,
    },
    {
      title: "Autonomous Kanban Orchestration",
      desc: "Translate high-level product directives into interconnected task nodes, managing dynamic priority matrices and dependency chains without manual intervention overhead.",
      badge: "Real-Time Sync",
      icon: CheckSquare,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {features.map((f) => {
        const Icon = f.icon;
        return (
          <div
            key={f.title}
            className="bg-card border-border hover:border-brand/60 group rounded-xl border p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="border-border bg-secondary text-brand group-hover:bg-brand group-hover:text-brand-foreground inline-flex rounded-lg border p-2.5 transition-colors">
                <Icon className="h-5 w-5" />
              </div>
              <span className="border-border bg-secondary/70 text-muted-foreground rounded-full border px-2.5 py-0.5 font-mono text-[10px]">
                {f.badge}
              </span>
            </div>
            <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
            <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
              {f.desc}
            </p>
          </div>
        );
      })}
    </div>
  );
}
