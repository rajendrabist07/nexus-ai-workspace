# Nexus AI Workspace

All-in-one, multi-tenant **AI-Powered Collaborative Operating System** built with Next.js App Router, TypeScript (strict mode), Prisma ORM, PostgreSQL, Better Auth, and Tailwind CSS v4.

## Core Capabilities

- **Multi-Tenant Workspaces & RBAC:** Isolated organizations with `OWNER`, `ADMIN`, `MEMBER`, and `VIEWER` role permissions, email invite tokens, and workspace activity audit logs.
- **Context-Aware AI Copilot (`/copilot`):** Streaming `ReadableStream` responses grounded with `@doc` and `@task` workspace citations and multi-model routing.
- **Smart Docs (`/documents`):** Versioned Markdown knowledge base with public sharing slugs and inline AI actions (Rewrite, Summarize, Extract Tasks, Translate).
- **AI Task Orchestrator (`/tasks`):** Kanban board with an AI Project Manager that breaks high-level goals into prioritized, hour-estimated subtasks.
- **Workflow Studio (`/workflows`):** Reusable prompt templates and multi-step chains with run-count tracking.
- **Credit Metering & SaaS Billing (`/settings`):** `FREE`, `PRO`, and `ENTERPRISE` tiers, monthly credit quotas, `UsageLog` audit trail, and webhook endpoint (`/api/billing/webhook`).
- **Marketing & Technical SEO (`/marketing`):** Interactive playground, Bento feature showcase, seat pricing estimator, FAQ accordion, dynamic OG image (`/opengraph-image`), SVG favicon (`/icon.svg`), `sitemap.xml`, `robots.txt`, and JSON-LD structured data.

## Architecture

```text
app/
├── (auth)/               # Login & Register routes
├── (dashboard)/          # Protected Workspace OS (Overview, Copilot, Docs, Tasks, Workflows, Settings)
├── marketing/            # Product landing page + JSON-LD
└── api/                  # Better Auth, Workspaces, AI Streaming, AI Assist, Billing Webhook
lib/
├── ai/                   # Multi-model provider + free deterministic streaming fallback
├── validations/          # Zod schemas for all API & Server Action boundaries
├── auth/                 # Better Auth configuration
├── env.ts                # Validated environment config
├── logger.ts             # Structured JSON logger
└── rate-limit.ts         # Sliding-window API rate limiter
services/                 # Domain services & RBAC authorization checks
actions/                  # Next.js Server Actions with revalidatePath
```

## Quick Start

1. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `BETTER_AUTH_SECRET`.
2. Install dependencies and push the Prisma schema:
   ```bash
   npm install
   npx prisma db push
   npx prisma generate
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Verify TypeScript, lint, tests, and production build:
   ```bash
   npx tsc --noEmit
   npm run lint
   node --test tests/core.test.ts
   npm run build
   ```
