# Nexus AI Workspace

Multi-tenant **AI-Powered Collaborative Workspace** built with Next.js 16 (App Router), TypeScript (strict mode), Prisma ORM, PostgreSQL, Better Auth, Zod, and Tailwind CSS v4.

## Try It in 60 Seconds

1. Copy `.env.example` to `.env` and set `DATABASE_URL` + `BETTER_AUTH_SECRET`.
2. Install dependencies, push schema, and start the dev server:
   ```bash
   npm install
   npx prisma db push
   npm run dev
   ```
3. Open `http://localhost:3000/register` and create any account.
   - Your personal workspace is **automatically provisioned and seeded** with 2 Smart Docs (`Q4 AI Workspace Launch Spec` and `API Security & Rate Limit Runbook`), 6 Kanban tasks across all 4 columns, and 1 multi-step Workflow.
   - **No paid API key required**: when `GEMINI_API_KEY` and `OPENAI_API_KEY` are unset, all AI features run on the **Deterministic demo engine** (clearly badged in the UI).

---

## Architecture

```mermaid
flowchart LR
  Client["Next.js Client UI"] -->|"Zod-validated payloads"| Handlers["Route Handlers & Server Actions"]
  Handlers -->|"Session check"| Auth["Better Auth"]
  Handlers -->|"requireWorkspaceRole(userId, workspaceId, minRole)"| RBAC["Authz Service"]
  Handlers -->|"Scoped { id, workspaceId } queries"| Services["Domain Services"]
  Services -->|"Atomic updateMany + UsageLog"| Billing["Credit Metering"]
  Services --> DB["PostgreSQL (Prisma)"]
  Services -->|"Provider Interface + AbortSignal"| AI["AI Engine (Gemini / OpenAI / Deterministic)"]
```

### Multi-Tenant Isolation & RBAC

- **Role Hierarchy**: `OWNER > ADMIN > MEMBER > VIEWER` (`constants/roles.ts`). `VIEWER` is strictly read-only across all mutations and AI execution endpoints.
- **Boundary Enforcement**: Every route handler and Server Action authenticates the session (`getCurrentUser()`), validates inputs with Zod, and calls `requireWorkspaceRole(userId, workspaceId, minRole)` or `requireWorkspacePermission(...)` (`services/authz.service.ts`).
- **Composite Scoping**: Tenant resources (`Document`, `Task`, `AiWorkflow`, `AiThread`) are queried and mutated using both `id` and `workspaceId` (`findFirst` / `updateMany` / `deleteMany`), never by `id` alone.
- **Verification**: Cross-tenant read/update/delete, `VIEWER` mutation blocks, and concurrent credit deduction are tested in `tests/security.integration.test.ts`.

### Atomic Credit Metering Flow

1. `reserveCredits()` executes an atomic conditional `prisma.subscription.updateMany`:
   - `where: { workspaceId, creditsUsed: { lte: sub.monthlyCredits - credits } }`
   - `data: { creditsUsed: { increment: credits } }`
   - If `count !== 1`, returns `402 Payment Required` (`CREDITS_EXHAUSTED`) — preventing concurrent overdrafts.
2. Creates a `UsageLog` row with `status: "RESERVED"`.
3. On AI completion, `finalizeCredits()` updates the `UsageLog` row (`status: "COMPLETED"`, actual model & tokens).
4. On provider error, timeout, or stream abort before output, `refundCredits()` decrements `creditsUsed` and marks `UsageLog` as `status: "REFUNDED"`.

---

## Core Capabilities

- **AI Copilot (`/copilot`)**: NDJSON streaming with `AbortController` stop, workspace-scoped `@doc` / `@task` retrieval, untrusted-data prompt delimiters, server-verified citation chips linking to source records, persistent `AiThread` history truncated by token budget, and transparent engine labeling.
- **Smart Docs (`/documents` & `/docs/[slug]`)**: Edit / Split / Preview Markdown editor, debounced autosave (`1200ms`) with status indicator, soft delete (`deletedAt`), `DocumentVersion` snapshots with restore, Private (`Lock`) vs Public (`Globe`) read-only links, and inline AI assist (Rewrite, Summarize, Extract Tasks, multi-language Translate).
- **Task Orchestrator (`/tasks`)**: Kanban board with HTML5 drag-and-drop, keyboard-accessible column move controls, optimistic updates with rollback, and AI goal breakdown with Zod-validated JSON output + an editable review step before transactional insert.
- **Workflow Studio (`/workflows`)**: Sequential multi-step prompt chains (`WorkflowStep[]`) with live NDJSON per-step streaming, stop-on-failure with credit refund, and `WorkflowRun` execution history.
- **Team & Billing (`/settings`)**: Role management, member invites, plan tier switching, `UsageLog` audit trail, and an `OWNER`-only **Reset demo data** action.

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (pooler or direct) |
| `DIRECT_URL` | Yes (Prisma CLI) | Direct PostgreSQL URL for `prisma db push` / migrations |
| `BETTER_AUTH_SECRET` | Yes | 32+ char random secret for session signing |
| `BETTER_AUTH_URL` | Yes | Base URL of the app (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL used for metadata & trusted origins |
| `GEMINI_API_KEY` | No | Google Gemini API key (falls back to deterministic engine if unset) |
| `OPENAI_API_KEY` | No | OpenAI API key |
| `RESEND_API_KEY` | No | Resend API key for security alert emails |
| `EMAIL_FROM` | No | Sender address for Resend emails |
| `STRIPE_SECRET_KEY` | No | Optional Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | No | Required to enable `POST /api/billing/webhook` (fails closed with `503` if unset) |

---

## Known Limitations

- **In-memory rate limiting**: `lib/rate-limit.ts` uses a per-instance `Map`; in multi-instance serverless deployments, replace with Redis/Upstash for global coordination.
- **No Stripe Checkout UI**: Plan switching in `/settings` updates the subscription tier directly for evaluation; `/api/billing/webhook` is signature-verified (`503` when `STRIPE_WEBHOOK_SECRET` is unset).
- **Single-user / workspace-scoped RAG**: Copilot retrieval uses direct server-side record fetching (`@doc` / `@task` mentions) rather than vector embeddings.
- **Roadmap items**: Enterprise SSO, formal SLA, CSV usage export, and priority vector indexing are labeled as Roadmap on the pricing page.

---

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```
