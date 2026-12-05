# Nexus AI Workspace — Production Hardening Audit (Phase 0)

**Date:** 2026-12-05  
**Scope:** Read-only audit of `nexus-ai-workspace` (no source code modified in Phase 0).  
**Baseline:** `npx tsc --noEmit` (PASS), `npm run lint` (PASS), `npm test` (2 files, 20 tests PASS).

---

## 1. Severity-Ranked Findings

### Critical / Security
1. **[SEC-01] No PostgreSQL Row-Level Security (RLS) or Single Tenant DAL**
   - **Evidence:** `prisma/migrations/` contains only `20260725112927_init` and `20260803121716_better_auth` (no `ENABLE ROW LEVEL SECURITY` or `FORCE ROW LEVEL SECURITY`). Direct `prisma.*` calls are made inside route handlers (`app/api/ai/chat/route.ts:83,97,115,153,233`, `app/api/ai/threads/route.ts:32,49`, `app/api/workflows/run/route.ts:45,124,152,240,248,270`) rather than a single tenant-context Data Access Layer.
   - **Impact:** Application relies solely on TypeScript `where: { workspaceId }` clauses; no database-level defense-in-depth (`SET LOCAL app.workspace_id`) with a non-superuser role.

2. **[SEC-02] Plan Entitlements (`maxMembers`, `maxWorkspaces`) Defined but Not Enforced**
   - **Evidence:** `constants/plans.ts:7-8,21-22,36-37` defines `maxMembers` and `maxWorkspaces`, but `services/workspace.service.ts:11-50` (`createWorkspaceForUser`) and `services/workspace.service.ts:184-218` (`inviteWorkspaceMember`) never check `PLAN_TIERS[tier]` limits.
   - **Impact:** A `FREE` workspace can create unlimited workspaces and invite unlimited members.

3. **[SEC-03] `resetDemoDataAction` Missing Zod Validation**
   - **Evidence:** `actions/workspace.ts:87-94` validates `workspaceId` with `typeof workspaceId !== "string"` instead of a Zod schema.

### High / Data Loss & Integrity
4. **[DATA-01] Smart Docs Lacks Optimistic Concurrency Control (`version` Conflict Check)**
   - **Evidence:** `services/document.service.ts:107-116` runs `updateMany({ where: { id: input.id, workspaceId: input.workspaceId, deletedAt: null }, data: { ..., version: { increment: 1 } } })` without checking `expectedVersion` or `updatedAt`.
   - **Impact:** Two tabs or concurrent editors silently overwrite each other.

5. **[DATA-02] Smart Docs AI Summaries & Translations Not Persisted**
   - **Evidence:** `components/documents/smart-docs-editor.tsx:79,269` stores AI assist output only in `useState("")` (`aiResult`); refreshing the page loses the summary/translation.

6. **[DATA-03] Credit Metering Uses Mutable `creditsUsed` Counter Instead of Append-Only Ledger + No Monthly Reset**
   - **Evidence:** `services/billing.service.ts:42-47` increments `Subscription.creditsUsed` directly and never resets `creditsUsed` when `periodEnd` passes.

7. **[DATA-04] Task Extraction Not Linked to Source Doc & No Deduplication**
   - **Evidence:** `services/task.service.ts:251-287` (`commitOrchestratedTasks`) creates tasks from a goal string, not from a `Document` (`Task` model has no `sourceDocId` or `sourceExcerpt` in `prisma/schema.prisma:178-201`).

8. **[DATA-05] Kanban Drag-and-Drop Does Not Persist Card Ordering**
   - **Evidence:** `prisma/schema.prisma:178-201` has no `sortOrder` column on `Task`, and `components/tasks/task-board.tsx:480-492` only updates `status` on drop.

### Medium / Dead or Incomplete Features
9. **[FEAT-01] AI Copilot Threads Cannot Be Renamed or Deleted**
   - **Evidence:** `app/api/ai/threads/route.ts` only implements `GET` (no `PATCH` or `DELETE`), and `components/ai/copilot-chat.tsx:551-570` only lists and selects threads.

10. **[FEAT-02] Workspace Invites Have No Acceptance Flow & Members Cannot Be Removed**
    - **Evidence:** `services/workspace.service.ts:184-218` creates `WorkspaceInvite` rows with a `token`, but there is no `/invite/[token]` route or `acceptInvite` action, and no member removal/role-change endpoint.

11. **[FEAT-03] Workflow Studio Failed Steps Are Not Resumable**
    - **Evidence:** `app/api/workflows/run/route.ts:266-280` marks `WorkflowRun.status = "FAILED"` and refunds all credits, with no resume-from-failed-step capability.

### Medium / Mobile & UX
12. **[UX-01] Mobile (`375px`) Authenticated App Has No Navigation Drawer**
    - **Evidence:** `components/layout/sidebar.tsx:56` has `hidden ... md:flex`, and `components/layout/navbar.tsx` has no mobile menu button. Verified via Playwright at `375px`: `navVisible: false` on all 7 authenticated routes (`/`, `/workspace`, `/documents`, `/tasks`, `/copilot`, `/workflows`, `/settings`).

13. **[UX-02] Authenticated Shell Still Uses Legacy `indigo-*` Tokens**
    - **Evidence:** `components/layout/sidebar.tsx:85,108,131,140`, `components/layout/navbar.tsx:25`, `components/layout/command-palette.tsx:113`, `components/dashboard/overview-view.tsx:129,131,144`, `components/settings/team-billing-panel.tsx:109,155,180,197` use `indigo-*` instead of the "Ledger and Boundary" `brand` / semantic tokens.

14. **[UX-03] `Navbar` Links to `/marketing` Which Immediately Redirects to `/`**
    - **Evidence:** `components/layout/navbar.tsx:22` links `"Product Tour"` to `/marketing`, and `app/marketing/page.tsx:4` executes `redirect("/")`.

---

## 2. Per-Route & Per-Component Inventory

| Route / Component | Real (Persisted, Server-Validated) | Mock / Static / Dead | Mobile (`375`, `768`, `1440`) |
| --- | --- | --- | --- |
| `/` (`app/page.tsx`, `MarketingView`, `OverviewView`) | Landing SSR; Overview queries `getWorkspaceOverview` | `InteractivePlayground` uses static `PLAYGROUND_MODES` (labeled `"Simulated preview"`). `PLAN_TIERS` lists Roadmap items. | `0px` overflow at 375/768/1440; `navVisible: false` at 375px when logged in. |
| `/login`, `/register` (`LoginForm`, `RegisterForm`) | Better Auth email/password sign-in & sign-up; auto-provisions & seeds workspace on register. | None (uses `setTimeout(..., 150)` before `router.push` in `login-form.tsx:37`, `register-form.tsx:55`). | `0px` overflow at 375/768/1440. |
| `/workspace` (`CreateWorkspaceForm`) | `createWorkspaceAction` (Zod + Prisma). | `maxWorkspaces` entitlement not enforced. | `0px` overflow; no mobile nav drawer at 375px. |
| `/documents` (`SmartDocsEditor`) | Create, edit, debounced autosave (1200ms), `Cmd/Ctrl+S`, soft delete, `DocumentVersion` list & restore, public `/docs/[slug]`, inline AI assist. | AI `aiResult` summary/translation not persisted; no optimistic `version` conflict check; no "Extract tasks to Board" pipeline from doc. | `0px` overflow; no mobile nav drawer at 375px. |
| `/tasks` (`TaskBoard`) | CRUD tasks, `previewGoalBreakdownAction` (Zod-validated LLM JSON + fallback), `commitOrchestratedTasksAction`, status transitions. | Drag-and-drop does not persist `sortOrder`; tasks not linked to source `Document`. | `0px` overflow; mobile column tabs work at 375px; no mobile nav drawer. |
| `/copilot` (`CopilotChat`) | NDJSON streaming, `AbortController` stop, `@doc`/`@task` server-fetched citations, `.md`/`.txt` untrusted attachments, thread list & load. | Thread rename/delete missing; deterministic engine uses `setTimeout(r, 8)` pacing (`lib/ai/providers.ts:164`). | `0px` overflow; collapsible context drawer works; no mobile nav drawer. |
| `/workflows` (`WorkflowStudio`) | Create workflow, multi-step NDJSON execution, `WorkflowRun` persistence & expandable step drawer (`GET /api/workflows/run`). | Failed runs cannot be resumed from failed step. | `0px` overflow; no mobile nav drawer at 375px. |
| `/settings` (`TeamBillingPanel`) | Invite creation, `UsageLog` table, `OWNER`-only `resetDemoDataAction`. | `"Switch to Pro/Enterprise"` bypasses payment; invites have no accept UI; no member removal. | `0px` overflow; `UsageLog` scrolls horizontally; no mobile nav drawer. |

---

## 3. Code Search Audit Results

- **`TODO` / `FIXME` / `console.log` / `Math.random`:** `0` occurrences in `app/`, `components/`, `services/`, `actions/`, `lib/`.
- **`setTimeout` occurrences:**
  - UI copy-feedback timers (`1500ms`/`1800ms`) in `workflow-studio.tsx:179`, `markdown-renderer.tsx:43`, `copilot-chat.tsx:322`.
  - Auth redirect settle delay in `login-form.tsx:37`, `register-form.tsx:55`.
  - Debounced autosave (`1200ms`) in `smart-docs-editor.tsx:155`.
  - Deterministic stream pacing (`8ms`) in `lib/ai/providers.ts:164,521`.
- **Unauthenticated API routes / actions:** Only intentionally public routes: `/api/auth/[...all]`, `/api/health`, `/api/billing/webhook` (fails closed `503` when `STRIPE_WEBHOOK_SECRET` unset, `401` on bad signature).
- **Direct `prisma.*` outside `services/`:** `app/api/ai/chat/route.ts`, `app/api/ai/threads/route.ts`, `app/api/workflows/run/route.ts`, `app/api/health/route.ts`, `lib/auth/auth.ts`.

---

## 4. Pro / Upgrade UI Elements Inventory

| Location | UI Element | Current Behavior |
| --- | --- | --- |
| `components/marketing/interactive-demo.tsx:109-197` | `PricingSection` (Starter $0, Pro $24, Enterprise $99 + seat slider) | Links to `/register`. Lists Roadmap items (`priority RAG indexing`, `SSO (Roadmap)`, `SLA (Roadmap)`, `CSV export`). |
| `components/settings/team-billing-panel.tsx:188-237` | `"Switch to Starter/Pro/Enterprise"` buttons | Calls `upgradePlanAction` (`OWNER`-only) and immediately mutates `Subscription.tier` & `monthlyCredits` in DB with no payment provider or `"Billing not enabled"` notice. |
| `components/layout/sidebar.tsx:85-87,126-150` | `{tier}` badge & `AI Credits` progress bar | Displays `creditsUsed / monthlyCredits` and links to `/settings`. |
| `constants/plans.ts:1-48` | `PLAN_TIERS` (`maxMembers`, `maxWorkspaces`, `monthlyCredits`) | Only `monthlyCredits` is enforced in `billing.service.ts`; `maxMembers` and `maxWorkspaces` are not enforced. |
