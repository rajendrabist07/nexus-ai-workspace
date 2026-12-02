# Nexus AI Workspace — Evidence-Based Security & Product Audit

**Date:** 2026-12-02  
**Scope:** Full-stack audit of `nexus-ai-workspace` (no code changes made in Phase 0).

---

## 1. Feature Reality Matrix

| Feature | Claimed | Actually works (Y/N/Partial) | Evidence |
| --- | --- | --- | --- |
| **Smart Docs: create, edit, persist** | Create, edit, persist Markdown docs | **Y** | `actions/document.ts:17-85`, `services/document.service.ts:26-93`, `components/documents/smart-docs-editor.tsx:62-105` |
| **Smart Docs: version history** | "Versioned Markdown docs" (`components/marketing/interactive-demo.tsx:239`) | **Partial** | `prisma/schema.prisma:132` increments an integer `version` counter (`services/document.service.ts:77`), but there is **no** `DocumentVersion` table, no snapshot storage, and no UI to view/diff/restore previous versions. |
| **Smart Docs: Private/Public toggle** | Public link toggle & private enforcement | **Partial** | `components/documents/smart-docs-editor.tsx:107-119,239` always renders `<Globe />` even when Private, and there is no public `/docs/[slug]` route to actually view a public document. |
| **Smart Docs: AI rewrite/summarize/translate/extract tasks** | Inline AI rewrite, summary, translation, action extraction | **Partial** | `app/api/ai/assist/route.ts:13-95` works end-to-end, but UI hardcodes `Translate (NE)` (`components/documents/smart-docs-editor.tsx:268`) instead of a language selector, and `generateAiCompletion` silently falls back to stubbed strings (`lib/ai/providers.ts:69-83`). |
| **Task Orchestrator: goal to tasks with priority & effort** | AI-powered goal breakdown into prioritized tasks | **Partial (Fake AI)** | `services/task.service.ts:92-129` calls `generateAiCompletion` at line 96, **discards `aiResult.content`**, and always inserts hardcoded `deterministicTaskBreakdown(input.goal)` at line 111. No Zod validation of LLM output, no review step before inserting. |
| **Kanban: status transitions, persistence, drag & drop** | Kanban board with drag-and-drop | **Partial** | Status transitions via `<select>` persist (`components/tasks/task-board.tsx:96-103,238-253`), but **there is no drag-and-drop** (neither pointer nor keyboard), no empty column states, and `BACKLOG` status exists in schema (`prisma/schema.prisma:292`) without a board column. |
| **Copilot RAG: `@docs` / `@tasks` attach, server-side workspace-scoped retrieval** | Context-aware RAG with workspace-scoped retrieval | **Y (Retrieval) / Partial (Prompt safety)** | `app/api/ai/chat/route.ts:53-80` fetches docs/tasks with `where: { id, workspaceId }`. However, `buildCopilotSystemPrompt` (`lib/ai/prompts.ts:18-22`) injects raw doc/task content into the system prompt without untrusted-data delimiters or prompt-injection guardrails, and header always claims `"RAG Citations & Memory Active"` (`components/ai/copilot-chat.tsx:261`) even with 0 attachments. |
| **Copilot RAG: citations derived from retrieved records** | Grounded citations from retrieved records | **Partial** | `app/api/ai/chat/route.ts:146` stores `citationsJson` in DB, **never returns citations in the response** (`X-Thread-Id`, `X-Ai-Provider`, `X-Ai-Tokens` only, lines 155-157). Client (`components/ai/copilot-chat.tsx:99`) only echoes the user's attached `mentions` on the user bubble, not server-verified citations on the assistant message. |
| **Copilot: Memory Active & Thread Persistence** | "Memory Active" (`components/ai/copilot-chat.tsx:261`) | **Partial** | Server persists `AiThread` & `AiMessage` (`app/api/ai/chat/route.ts:120-149`) and loads last 12 messages when `threadId` is passed (lines 82-100), but UI has **no thread list/switcher** (reloading page loses `threadId`), and history is not truncated by token budget. |
| **Copilot: UI Scroll / Header Overlap** | Clean chat layout | **N (Bug)** | `components/ai/copilot-chat.tsx:60-65` scrolls smoothly on every message chunk, and layout/scroll container lacks proper flex-min-height / sticky header separation. |
| **Workflow Studio: save, share, execute multi-step chains** | "Save, share, and execute reusable multi-step AI chains" | **Partial** | Saving works (`services/workflow.service.ts:27-42`), but `stepsJson` is **never executed** — `executeWorkflow` (`services/workflow.service.ts:44-76`) runs a single `generateAiCompletion` on `promptTemplate`, does not stream per-step status, does not record run history, and `isShared` is never checked on read/execute. |
| **AI Engine: deterministic vs OpenAI/Gemini routing, streaming, abort, error handling** | Multi-model routing, real streaming, abort | **Partial** | `lib/ai/providers.ts:113-244` routes to OpenAI/Gemini/fallback, **but does not actually stream from OpenAI/Gemini** — it awaits full completion, then fakes streaming via `createTextStream` (`lines 246-264`). No `AbortController` support, no request timeouts, no mid-stream error events. UI displays `"Nexus Engine"` instead of `"Deterministic demo engine"` (`components/ai/copilot-chat.tsx:345`). |
| **Credit Metering: atomicity, refund on failure, quota/rate limits** | Atomic metering & audit trail | **N (Race condition)** | `services/billing.service.ts:36-58` uses **read-then-write** (`sub.creditsUsed + params.credits > sub.monthlyCredits` then `increment`), allowing concurrent requests to overdraft credits. Also `task.service.ts`, `workflow.service.ts`, `api/ai/assist`, and `api/ai/chat` call `generateAiCompletion` **before** checking/consuming credits, and never refund on failure. |
| **Marketing Claims (SSO, SLA, Audit Export, Seat Slider)** | Enterprise SSO, SLA, audit export, priority RAG indexing | **N (Unimplemented)** | `constants/plans.ts:27-44` claims SSO readiness, SLA, priority RAG indexing, audit export — none exist. Seat slider (`components/marketing/interactive-demo.tsx:109-140`) uses an undocumented `$4/seat` above 5 seats formula. |
| **Billing Webhook** | Stripe webhook | **N (Critical Vuln)** | `app/api/billing/webhook/route.ts:15-21` **fails open** when `STRIPE_WEBHOOK_SECRET` is unset (`if (env.STRIPE_WEBHOOK_SECRET && ...)`), allowing anyone unauthenticated to upgrade any workspace to `ENTERPRISE`. |

---

## 2. Prisma Queries, Server Actions & Route Handlers Audit

### 2A. Route Handlers & Server Actions

| Handler | Reads/Writes | Auth check | Workspace membership check | Role check | Resource scoped by `workspaceId` (Y/N) |
| --- | --- | --- | --- | --- | --- |
| `POST /api/auth/[...all]` (`app/api/auth/[...all]/route.ts:21`) | Auth/Session | N/A (public) | N/A | N/A | N/A |
| `GET /api/auth/[...all]` (`app/api/auth/[...all]/route.ts:9`) | Auth/Session | N/A (public) | N/A | N/A | N/A |
| `GET /api/workspaces` (`app/api/workspaces/route.ts:12`) | Reads workspaces | Y (`getCurrentUser`) | Y (`memberships: { some: { userId } }`) | N/A (user's own) | Y |
| `POST /api/workspaces` (`app/api/workspaces/route.ts:35`) | Writes workspace | Y (`getCurrentUser`) | N/A (creates new) | N/A (creates OWNER) | Y |
| `POST /api/ai/chat` (`app/api/ai/chat/route.ts:15`) | Reads docs/tasks/thread, Writes thread/messages/usage | Y (`getCurrentUser`) | Y (`requireWorkspacePermission`) | Y (`ai:execute`) | Y (`findFirst` with `workspaceId`) |
| `POST /api/ai/assist` (`app/api/ai/assist/route.ts:13`) | Writes usageLog/subscription | Y (`getCurrentUser`) | Y (`requireWorkspacePermission`) | Y (`ai:execute`) | Y |
| `POST /api/billing/webhook` (`app/api/billing/webhook/route.ts:13`) | Writes subscription | **N (FAILS OPEN if secret unset)** | N/A (webhook) | N/A (webhook) | **N (accepts arbitrary `workspaceId` unauthenticated when secret unset)** |
| `createWorkspaceAction` (`actions/workspace.ts:17`) | Writes workspace | Y | N/A (creates new) | N/A | Y |
| `inviteMemberAction` (`actions/workspace.ts:46`) | Writes invite/activityLog | Y | Y | Y (`members:manage`) | Y |
| `createDocumentAction` (`actions/document.ts:17`) | Writes document/activityLog | Y | Y | Y (`content:write`) | Y |
| `updateDocumentAction` (`actions/document.ts:52`) | Reads/Writes document | Y | Y | Y (`content:write`) | **Partial** (`findFirst({ id, workspaceId })` then `update({ where: { id } })` — TOCTOU) |
| `deleteDocumentAction` (`actions/document.ts:87`) | Writes document | Y | Y | Y (`content:write`) | Y (`deleteMany({ id, workspaceId })`) — **Missing Zod validation** |
| `createTaskAction` (`actions/task.ts:21`) | Writes task/activityLog | Y | Y | Y (`content:write`) | Y |
| `updateTaskAction` (`actions/task.ts:51`) | Reads/Writes task | Y | Y | Y (`content:write`) | **Partial** (`findFirst({ id, workspaceId })` then `update({ where: { id } })`) |
| `deleteTaskAction` (`actions/task.ts:81`) | Writes task | Y | Y | Y (`content:write`) | Y (`deleteMany({ id, workspaceId })`) — **Missing Zod validation** |
| `breakdownGoalAction` (`actions/task.ts:98`) | Writes tasks/usage/activity | Y | Y | Y (`ai:execute`) | Y |
| `createWorkflowAction` (`actions/workflow.ts:13`) | Writes workflow | Y | Y | Y (`content:write`) | Y |
| `runWorkflowAction` (`actions/workflow.ts:49`) | Reads/Writes workflow/usage | Y | Y | Y (`ai:execute`) | **Partial** (`findFirst` with `workspaceId`, then `update({ where: { id } })`; `isShared` ignored) |
| `upgradePlanAction` (`actions/billing.ts:10`) | Writes subscription | Y | Y | Y (`billing:manage`) | Y |

### 2B. Every Prisma Query in `services/` and `lib/`

Flagged **`N`** or **`Partial`** items:
1. `services/workspace.service.ts:61-72` — `getWorkspaces()`: `prisma.workspace.findMany()` with **NO `userId` or `workspaceId` scope** (unused export, dangerous if called).
2. `services/workspace.service.ts:51-59` — `createWorkspace()`: unauthenticated helper creating orphan workspace without owner.
3. `services/workspace.service.ts:236-242` — `updateWorkspace(id)` & `deleteWorkspace(id)`: `prisma.workspace.update({ where: { id } })` / `delete({ where: { id } })` with **NO membership/role check inside service** (flagged **N**).
4. `services/document.service.ts:70-79` — `updateDocument()`: reads with `findFirst({ id, workspaceId })`, then writes with `prisma.document.update({ where: { id: existing.id } })` instead of atomic `updateMany({ where: { id, workspaceId } })`.
5. `services/task.service.ts:67-83` — `updateTask()`: reads with `findFirst({ id, workspaceId })`, then writes with `prisma.task.update({ where: { id: existing.id } })` instead of atomic `updateMany({ where: { id, workspaceId } })`.
6. `services/workflow.service.ts:71-74` — `executeWorkflow()`: `prisma.aiWorkflow.update({ where: { id: workflow.id } })` without `workspaceId` in `where`.
7. `services/billing.service.ts:41-45` — `checkAndConsumeCredits()`: `prisma.subscription.update({ where: { id: sub.id } })` after non-atomic read check (`sub.creditsUsed + params.credits > sub.monthlyCredits`).
8. `services/billing.service.ts:68-75` — `upgradeWorkspacePlan()`: `prisma.subscription.update({ where: { id: sub.id } })`.
9. `lib/auth/auth.ts:135` — `prisma.user.findUnique({ where: { id: session.userId } })` (User-scoped, OK).
10. `services/authz.service.ts:8` — `prisma.membership.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } })` (Composite key, OK).

---

## 3. Infrastructure, Secrets & Security Posture

- **`.env.example` completeness:** **Incomplete.** `.env` and `prisma.config.ts` use `DIRECT_URL`, and `lib/auth/auth.ts` references `BETTER_AUTH_URL`, `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, but `DIRECT_URL` and `BETTER_AUTH_URL` are missing from `.env.example` and `lib/env.ts`.
- **Secrets in git history:** Checked `git log --all --full-history -- ".env*" "*.db"` and searched for `sk-`, `AIza`, `re_`. `.env` and `dev.db` were **not** committed to git history; only `.env.example` was committed.
- **Security headers (`next.config.ts:8-22`):** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` are present. **Missing:** `Content-Security-Policy` (including `frame-ancestors 'none'`).
- **CORS:** Next.js App Router default (same-origin); no permissive `Access-Control-Allow-Origin: *` headers found.
- **Cookie flags & Session expiry (`lib/auth/auth.ts:63-75`):**
  - `expiresIn: 60 * 60 * 24 * 7` (7 days), `updateAge: 60 * 60 * 24` (24h).
  - `useSecureCookies: process.env.NODE_ENV === "production"` (Better Auth sets `httpOnly: true` and `sameSite: "lax"` by default).
  - **Issue:** `resolveTrustedOrigins` (`lib/auth/auth.ts:31-39`) trusts **any** `*.vercel.app` origin (`reqOrigin.endsWith(".vercel.app")`), which is overly broad and weakens CSRF/origin protection.
- **CSRF posture of Server Actions:** Next.js Server Actions enforce `Origin` vs `Host` header checks by default; however, `deleteDocumentAction` and `deleteTaskAction` lack Zod validation.
- **Rate limiting (`lib/rate-limit.ts`):**
  - In-memory `Map` (single-instance only; documented limitation on serverless).
  - Applied to `POST /api/auth/[...all]` (15/min by `x-forwarded-for` IP), `POST /api/ai/chat` (20/min per user), `POST /api/ai/assist` (20/min per user).
  - **Missing:** Per-workspace rate limiting on AI endpoints, and rate limiting on AI Server Actions (`breakdownGoalAction`, `runWorkflowAction`).
- **Logging (`lib/prisma/client.ts:17`):** Prisma logs `"query"` in all environments, which can leak prompt/user data in production logs. `logger.ts` lacks request IDs.
