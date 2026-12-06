# Nexus AI Workspace — Operations & Security Runbook

## 1. Environment Variables
See `.env.example` and `lib/env.ts`:
- `DATABASE_URL`: Runtime PostgreSQL connection string (recommended: dedicated non-owner `nexus_app` role with `NOBYPASSRLS` so PostgreSQL `FORCE ROW LEVEL SECURITY` is active).
- `DIRECT_URL`: Direct PostgreSQL URL used by `npx prisma migrate deploy` (migration owner role).
- `BETTER_AUTH_SECRET`: 32+ char secret for session signing.
- `BETTER_AUTH_URL` & `NEXT_PUBLIC_APP_URL`: Canonical origin URLs.
- `GEMINI_API_KEY` / `OPENAI_API_KEY`: Optional live LLM provider keys. When unset, AI routes run on the deterministic local engine.
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`: Optional distributed rate limiter. When unset, `InMemoryRateLimiter` is used.
- `STRIPE_WEBHOOK_SECRET`: Enables `POST /api/billing/webhook` (fails closed with `503` when unset).

## 2. Database Migrations & Rollback
- **Apply pending migrations:**
  ```bash
  npx prisma migrate deploy
  ```
- **Verify migration status:**
  ```bash
  npx prisma migrate status
  ```
- **Rollback strategy:** Migrations are strictly additive (`ALTER TABLE ... ADD COLUMN`, `CREATE TABLE`, `ENABLE ROW LEVEL SECURITY`). To roll back a release, deploy the previous application image first (backward-compatible schema), and only drop new columns/tables after confirming zero traffic on the new code.

## 3. PostgreSQL Row-Level Security (Non-Superuser Role Setup)
In Supabase SQL Editor, create a non-owner runtime user for `DATABASE_URL` while keeping `DIRECT_URL` as `postgres` for migrations:
```sql
CREATE USER nexus_app WITH PASSWORD '<strong-random-password>' NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO nexus_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO nexus_app;
```
Set `DATABASE_URL` in `.env` and Vercel to use `nexus_app`. All tenant queries run inside `withWorkspaceContext` (`lib/prisma/tenant-dal.ts`), which sets `app.workspace_id` transaction-locally (`set_config(..., true)`).

## 4. Key Rotation
- **`BETTER_AUTH_SECRET`**: Rotate in Vercel/hosting env vars and redeploy; existing sessions will be invalidated and users will re-authenticate.
- **`GEMINI_API_KEY` / `OPENAI_API_KEY`**: Rotate in provider console, update env var, and redeploy (zero downtime; deterministic fallback covers transient failures).
- **`STRIPE_WEBHOOK_SECRET`**: Update webhook signing secret in Stripe + hosting env vars simultaneously.

## 5. Health Check & Observability
- `GET /api/health` pings PostgreSQL (`SELECT 1`) and returns `200 { status: "ok", db: "ok" }` or `503 { status: "degraded", db: "down" }` with `X-Request-Id`.
- Structured JSON logs (`lib/logger.ts`) include `requestId`, `workspaceId`, `route`, `latencyMs`, `credits`, and `provider`, and automatically redact `prompt`, `content`, `message`, `email`, `password`, `token`, `secret`, `authorization`, and `cookie`.

## 6. Dependency Audit Triage (`npm audit --omit=dev`)
Observed `6` vulnerabilities (`5 high`, `1 critical`) in `next@16.2.11` and its nested `postcss` / `sharp` dependencies:
- `next` (`GHSA-rhh4-g77r-r9qj` — `use cache` with binary args): This app does not use Next.js `'use cache'` directives with binary arguments.
- `next/node_modules/postcss` (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`): Build-time CSS processing only; untrusted user CSS is never compiled.
- `sharp` (`GHSA-f88m-g3jw-g9cj`, `GHSA-rgj7-g3m4-5g8c`, `GHSA-wq5f-xc86-pv6w`): No untrusted user image uploads are processed through `sharp`.
- **Remediation plan:** Upgrade `next` to `>=16.5.0` in a dedicated framework-upgrade PR (`npm audit fix --force` is avoided in hardening to prevent unreviewed breaking changes).
