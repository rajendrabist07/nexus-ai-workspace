# Nexus AI Workspace

Multi-tenant **AI-Powered Collaborative Workspace** built with Next.js 16 (App Router), TypeScript (strict mode), Prisma ORM, PostgreSQL, Better Auth, Zod, and Tailwind CSS v4.

---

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

## Architecture Overview

### 1. Multi-Tenant Isolation & RBAC

```mermaid
flowchart LR
  Req["HTTP Request / Server Action"] -->|"getCurrentUser()"| Auth["lib/auth-session.ts"]
  Auth -->|"requireWorkspaceRole(userId, workspaceId, minRole)"| RBAC["services/authz.service.ts"]
  RBAC -->|"OWNER > ADMIN > MEMBER > VIEWER"| Gate{"Authorized?"}
  Gate -->|"No"| Deny["403 Forbidden"]
  Gate -->|"Yes"| Query["Scoped { id, workspaceId } Prisma Query"]
  Query -->|"Missing"| NotFound["404 Not Found"]
```

- **Role Hierarchy**: `OWNER > ADMIN > MEMBER > VIEWER` (`constants/roles.ts`). `VIEWER` is strictly read-only across all mutations and AI execution endpoints.
- **Composite Scoping**: Tenant resources (`Document`, `Task`, `AiWorkflow`, `AiThread`, `UsageLog`) are queried and mutated using both `id` and `workspaceId` (`findFirst` / `updateMany` / `deleteMany`), never by `id` alone.

### 2. Atomic Credit Ledger

```mermaid
flowchart LR
  Call["AI Endpoint"] -->|"reserveCredits()"| SQL["Conditional SQL UPDATE (creditsUsed + cost <= monthlyCredits)"]
  SQL -->|"updatedRows != 1"| Quota["402 QUOTA_EXCEEDED"]
  SQL -->|"updatedRows == 1"| Log["UsageLog (status: RESERVED)"]
  Log --> Stream["NDJSON Stream"]
  Stream -->|"Success / Partial"| Finalize["finalizeCredits() -> COMPLETED"]
  Stream -->|"Error / Abort (0 tokens)"| Refund["refundCredits() -> REFUNDED (idempotent)"]
```

- `reserveCredits()` (`services/billing.service.ts`) executes an atomic conditional SQL `UPDATE` inside `prisma.$transaction`, throwing `402 QUOTA_EXCEEDED` when remaining credits are insufficient.
- `refundCredits()` claims the `UsageLog` row via `updateMany({ where: { id, workspaceId, status: "RESERVED" }, data: { status: "REFUNDED" } })` before decrementing `Subscription.creditsUsed`, preventing double-refunds and cross-workspace tampering.

### 3. Grounded RAG & Untrusted Attachments

```mermaid
flowchart LR
  Client["Copilot Client"] -->|"mention IDs + .md/.txt attachments"| Zod["aiChatRequestSchema (Zod)"]
  Zod -->|"workspaceId-scoped findFirst"| Fetch["Server-Fetched Docs & Tasks"]
  Fetch -->|"stripControlChars + delimiters"| Prompt["<workspace_context> & <untrusted_attachments>"]
  Prompt -->|"AbortSignal + 30s timeout"| Provider["Gemini / OpenAI / Deterministic"]
  Provider -->|"NDJSON meta.citations + tokens"| UI["Clickable Citation Chips"]
```

- **Prompt-Injection Boundary**: Retrieved records and local `.md`/`.txt` attachments (capped at 3 files, 100 KB each) are stripped of control characters, wrapped in `<workspace_context>` / `<untrusted_attachments>`, and declared as untrusted data.
- **Pluggable Rate Limiter**: `lib/rate-limit.ts` provides `InMemoryRateLimiter` (default) and `UpstashRestRateLimiter` (when `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` are set). Auth routes fail-closed; AI routes fail-open with a logged warning.

---

## Core Capabilities

- **AI Copilot (`/copilot`)**: NDJSON streaming with `AbortController` stop, inline `@` mention popover (`role="listbox"`), `.md`/`.txt` local attachments, server-verified citation chips linking to source records, collapsible mobile context drawer, and persistent `AiThread` history.
- **Smart Docs (`/documents` & `/docs/[slug]`)**: Edit / Split / Preview Markdown editor, `Cmd/Ctrl+S` save, debounced autosave (`1200ms`), live word/character count, side-by-side Version History diff preview before restore, and Private/Public read-only links.
- **Task Orchestrator (`/tasks`)**: Kanban board with mobile column filter tabs, accessible priority badges (color + icon), drag-and-drop + touch/keyboard move controls, and AI goal breakdown with Zod-validated JSON output.
- **Workflow Studio (`/workflows`)**: Sequential multi-step prompt chains with untrusted step delimiters, live NDJSON per-step streaming, stop-on-failure with credit refund, and an expandable `WorkflowRun` step-inspection drawer.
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
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis REST URL for distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis REST token |
| `RESEND_API_KEY` | No | Resend API key for security alert emails |
| `EMAIL_FROM` | No | Sender address for Resend emails |
| `STRIPE_SECRET_KEY` | No | Optional Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | No | Required to enable `POST /api/billing/webhook` (fails closed with `503` if unset) |

---

## Known Limitations and Roadmap

- **No Stripe Checkout UI**: Plan switching in `/settings` updates the subscription tier directly for evaluation; `/api/billing/webhook` is signature-verified (`503` when `STRIPE_WEBHOOK_SECRET` is unset).
- **Direct ID RAG vs. Vector Embeddings**: Copilot retrieval uses server-side record fetching (`@doc` / `@task` mentions) and local `.md`/`.txt` attachments rather than `pgvector` embeddings.
- **Monthly Quota Auto-Reset**: `Subscription.periodEnd` is stored on creation; automatic monthly `creditsUsed` rollover on `periodEnd` is planned.
- **Roadmap**: Enterprise SSO (SAML/OIDC), CSV usage export, and vector-indexed workspace search.

## What I Would Do Next

1. Add automatic `periodEnd` rollover inside `reserveCredits()` so monthly quotas reset without an external cron job.
2. Add `pgvector` embeddings for semantic `@doc` discovery across large workspaces while preserving `{ id, workspaceId }` filtering.
3. Wire Stripe Checkout + Customer Portal sessions to complement the existing `/api/billing/webhook` handler.

---

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
npx playwright test
```
