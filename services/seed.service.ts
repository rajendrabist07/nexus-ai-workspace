import { prisma } from "@/lib/prisma/client";
import { requireWorkspaceRole } from "@/services/authz.service";

export async function seedDemoWorkspaceData(
  workspaceId: string,
  userId: string,
) {
  await prisma.$transaction(
    async (tx) => {
    const doc1 = await tx.document.create({
      data: {
        workspaceId,
        authorId: userId,
        title: "Q4 AI Workspace Launch Spec",
        isPublic: false,
        content: [
          "# Q4 AI Workspace Launch Spec",
          "",
          "## Overview",
          "Ship multi-tenant RBAC, atomic AI credit metering, and grounded Copilot citations for engineering teams.",
          "",
          "## Core Milestones",
          "- **Tenant Isolation**: Every document, task, workflow, and thread is scoped by `workspaceId`.",
          "- **Atomic Credit Ledger**: Conditional `updateMany` prevents overdrafts under concurrent AI load.",
          "- **Grounded Copilot**: Citations are derived strictly from server-fetched workspace records.",
          "",
          "## Acceptance Criteria",
          "1. Cross-tenant reads/writes return `403 Forbidden` or `404 Not Found`.",
          "2. Viewer role is strictly read-only across all mutations and AI endpoints.",
        ].join("\n"),
      },
    });

    await tx.documentVersion.create({
      data: {
        documentId: doc1.id,
        version: 1,
        title: doc1.title,
        content: doc1.content,
        authorId: userId,
      },
    });

    const doc2 = await tx.document.create({
      data: {
        workspaceId,
        authorId: userId,
        title: "API Security & Rate Limit Runbook",
        isPublic: false,
        content: [
          "# API Security & Rate Limit Runbook",
          "",
          "## Security Controls",
          "- Zod validation at every route handler and server action boundary.",
          "- Per-user and per-workspace sliding window rate limits on `/api/ai/*` and `/api/auth/*`.",
          "- CSP `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy`.",
        ].join("\n"),
      },
    });

    await tx.documentVersion.create({
      data: {
        documentId: doc2.id,
        version: 1,
        title: doc2.title,
        content: doc2.content,
        authorId: userId,
      },
    });

    await tx.task.createMany({
      data: [
        {
          workspaceId,
          title: "Finalize Q4 launch readiness checklist",
          description: "Verify health check, CSP headers, and Playwright smoke tests.",
          status: "TODO",
          priority: "HIGH",
          estimatedHours: 2,
          tags: "launch,qa",
          aiGenerated: false,
        },
        {
          workspaceId,
          title: "Configure Gemini API key for live streaming",
          description: "Add GEMINI_API_KEY in environment variables for live LLM responses.",
          status: "TODO",
          priority: "MEDIUM",
          estimatedHours: 1,
          tags: "ai,infra",
          aiGenerated: false,
        },
        {
          workspaceId,
          title: "Implement NDJSON Copilot citation chips",
          description: "Render clickable source badges derived from server-fetched docs and tasks.",
          status: "IN_PROGRESS",
          priority: "HIGH",
          estimatedHours: 3,
          tags: "copilot,rag",
          aiGenerated: true,
        },
        {
          workspaceId,
          title: "Audit atomic credit metering under concurrency",
          description: "Run 20 parallel requests against 5-credit workspace to confirm zero overdraft.",
          status: "IN_PROGRESS",
          priority: "URGENT",
          estimatedHours: 2.5,
          tags: "billing,security",
          aiGenerated: false,
        },
        {
          workspaceId,
          title: "Review multi-step Workflow Studio schema",
          description: "Validate sequential step execution and WorkflowRun persistence.",
          status: "IN_REVIEW",
          priority: "MEDIUM",
          estimatedHours: 2,
          tags: "workflows",
          aiGenerated: true,
        },
        {
          workspaceId,
          title: "Enforce OWNER > ADMIN > MEMBER > VIEWER RBAC",
          description: "Centralized requireWorkspaceRole helper verified by integration tests.",
          status: "DONE",
          priority: "URGENT",
          estimatedHours: 4,
          tags: "security,rbac",
          aiGenerated: false,
        },
      ],
    });

    await tx.aiWorkflow.create({
      data: {
        workspaceId,
        createdById: userId,
        name: "Spec to Sprint Execution Plan",
        description:
          "Extracts engineering requirements from raw notes and outputs a prioritized sprint checklist.",
        promptTemplate:
          "Analyze the following notes and extract key requirements:\n\n{{input}}",
        stepsJson: JSON.stringify([
          {
            title: "Extract Technical Requirements",
            instruction:
              "Identify the core goals, constraints, and security risks from:\n\n{{input}}",
          },
          {
            title: "Draft Sprint Checklist",
            instruction:
              "Convert the extracted requirements into a prioritized 4-item engineering checklist:\n\n{{input}}",
          },
        ]),
        isShared: true,
      },
    });
  },
    { timeout: 20_000 },
  );
}

export async function resetDemoWorkspaceData(
  workspaceId: string,
  userId: string,
) {
  await requireWorkspaceRole(userId, workspaceId, "OWNER");

  await prisma.$transaction(
    async (tx) => {
    await tx.document.deleteMany({ where: { workspaceId } });
    await tx.task.deleteMany({ where: { workspaceId } });
    await tx.aiWorkflow.deleteMany({ where: { workspaceId } });
  });

  await seedDemoWorkspaceData(workspaceId, userId);

  await prisma.activityLog.create({
    data: {
      workspaceId,
      userId,
      action: "DEMO_DATA_RESET",
      entityType: "Workspace",
      entityId: workspaceId,
    },
  });
}
