-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "sortOrder" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "sourceDocId" TEXT,
ADD COLUMN     "sourceExcerpt" TEXT;

-- AlterTable
ALTER TABLE "WorkflowRun" ADD COLUMN     "failedStepIndex" INTEGER;

-- CreateTable
CREATE TABLE "DocumentArtifact" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "targetLanguage" TEXT,
    "content" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentArtifact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditLedger" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "usageLogId" TEXT,
    "entryType" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentArtifact_workspaceId_idx" ON "DocumentArtifact"("workspaceId");

-- CreateIndex
CREATE INDEX "DocumentArtifact_documentId_createdAt_idx" ON "DocumentArtifact"("documentId", "createdAt");

-- CreateIndex
CREATE INDEX "CreditLedger_workspaceId_createdAt_idx" ON "CreditLedger"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "CreditLedger_usageLogId_idx" ON "CreditLedger"("usageLogId");

-- CreateIndex
CREATE INDEX "Task_workspaceId_status_sortOrder_idx" ON "Task"("workspaceId", "status", "sortOrder");

-- CreateIndex
CREATE INDEX "Task_sourceDocId_idx" ON "Task"("sourceDocId");

-- AddForeignKey
ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_sourceDocId_fkey" FOREIGN KEY ("sourceDocId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreditLedger" ADD CONSTRAINT "CreditLedger_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill initial GRANT entries for existing Subscriptions
INSERT INTO "CreditLedger" ("id", "workspaceId", "userId", "entryType", "amount", "balanceAfter", "reason", "createdAt")
SELECT
  'cl_init_' || s."id",
  s."workspaceId",
  COALESCE((SELECT m."userId" FROM "Membership" m WHERE m."workspaceId" = s."workspaceId" AND m."role" = 'OWNER' LIMIT 1), 'system'),
  'GRANT',
  s."monthlyCredits" - s."creditsUsed",
  s."monthlyCredits" - s."creditsUsed",
  'Initial Phase 1 ledger backfill',
  CURRENT_TIMESTAMP
FROM "Subscription" s
WHERE NOT EXISTS (
  SELECT 1 FROM "CreditLedger" cl WHERE cl."workspaceId" = s."workspaceId"
);

-- Dedicated non-superuser, non-owner runtime role (when database permissions allow)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
    CREATE ROLE nexus_app NOLOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
  GRANT USAGE ON SCHEMA public TO nexus_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO nexus_app;
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END $$;

-- Row-Level Security (fail-closed when app.workspace_id is unset)
ALTER TABLE "Document" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Document" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_select ON "Document";
CREATE POLICY tenant_isolation_select ON "Document"
  FOR SELECT
  USING (
    "workspaceId" = NULLIF(current_setting('app.workspace_id', true), '')
    OR ("isPublic" = true AND "deletedAt" IS NULL AND "publicSlug" = NULLIF(current_setting('app.public_slug', true), ''))
  );
DROP POLICY IF EXISTS tenant_isolation_write ON "Document";
CREATE POLICY tenant_isolation_write ON "Document"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "DocumentVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentVersion" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "DocumentVersion";
CREATE POLICY tenant_isolation_policy ON "DocumentVersion"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "Document" d
      WHERE d.id = "documentId"
        AND d."workspaceId" = NULLIF(current_setting('app.workspace_id', true), '')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Document" d
      WHERE d.id = "documentId"
        AND d."workspaceId" = NULLIF(current_setting('app.workspace_id', true), '')
    )
  );

ALTER TABLE "DocumentArtifact" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentArtifact" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "DocumentArtifact";
CREATE POLICY tenant_isolation_policy ON "DocumentArtifact"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "Project" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Project" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "Project";
CREATE POLICY tenant_isolation_policy ON "Project"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "Task" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Task" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "Task";
CREATE POLICY tenant_isolation_policy ON "Task"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "AiThread" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiThread" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "AiThread";
CREATE POLICY tenant_isolation_policy ON "AiThread"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "AiMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiMessage" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "AiMessage";
CREATE POLICY tenant_isolation_policy ON "AiMessage"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "AiThread" t
      WHERE t.id = "threadId"
        AND t."workspaceId" = NULLIF(current_setting('app.workspace_id', true), '')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "AiThread" t
      WHERE t.id = "threadId"
        AND t."workspaceId" = NULLIF(current_setting('app.workspace_id', true), '')
    )
  );

ALTER TABLE "AiWorkflow" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiWorkflow" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "AiWorkflow";
CREATE POLICY tenant_isolation_policy ON "AiWorkflow"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "WorkflowRun" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowRun" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "WorkflowRun";
CREATE POLICY tenant_isolation_policy ON "WorkflowRun"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "Subscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subscription" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "Subscription";
CREATE POLICY tenant_isolation_policy ON "Subscription"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "UsageLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UsageLog" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "UsageLog";
CREATE POLICY tenant_isolation_policy ON "UsageLog"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "CreditLedger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreditLedger" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "CreditLedger";
CREATE POLICY tenant_isolation_policy ON "CreditLedger"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "ActivityLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ActivityLog" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "ActivityLog";
CREATE POLICY tenant_isolation_policy ON "ActivityLog"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));

ALTER TABLE "WorkspaceInvite" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkspaceInvite" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "WorkspaceInvite";
CREATE POLICY tenant_isolation_policy ON "WorkspaceInvite"
  FOR ALL
  USING ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''))
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.workspace_id', true), ''));
