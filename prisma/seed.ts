import "dotenv/config";
import { prisma } from "../lib/prisma/client";

async function main() {
  console.log("Seeding Nexus AI Workspace...");

  const user = await prisma.user.upsert({
    where: { email: "founder@nexus.ai" },
    update: {},
    create: {
      name: "Rajendra Bist",
      email: "founder@nexus.ai",
      emailVerified: true,
    },
  });

  const periodStart = new Date();
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  const workspace = await prisma.workspace.upsert({
    where: { slug: "nexus-core" },
    update: {},
    create: {
      name: "Nexus Core",
      slug: "nexus-core",
      description: "Primary AI engineering and product workspace",
      memberships: {
        create: {
          userId: user.id,
          role: "OWNER",
        },
      },
      subscription: {
        create: {
          tier: "PRO",
          status: "ACTIVE",
          monthlyCredits: 5000,
          creditsUsed: 320,
          periodStart,
          periodEnd,
        },
      },
    },
  });

  const project = await prisma.project.create({
    data: {
      name: "Q4 Platform Launch",
      description: "Multi-tenant RAG copilot and workflow engine release",
      workspaceId: workspace.id,
    },
  });

  await prisma.document.createMany({
    data: [
      {
        title: "Product Architecture & Vision",
        content:
          "# Nexus AI Operating System\n\nUnified workspace combining Smart Docs, Kanban Task Orchestration, and Context-Aware AI Copilot.\n\n## Core Pillars\n- Multi-tenant RBAC (Owner, Admin, Member, Viewer)\n- Grounded RAG citations across docs and tasks\n- Token usage metering & tier quotas",
        workspaceId: workspace.id,
        authorId: user.id,
      },
      {
        title: "Q4 Launch Engineering Spec",
        content:
          "# Engineering Spec\n\n## Objectives\n1. Zero-downtime streaming responses via ReadableStream\n2. Zod validation at every API boundary\n3. Cmd+K global command palette",
        workspaceId: workspace.id,
        authorId: user.id,
      },
    ],
  });

  await prisma.task.createMany({
    data: [
      {
        title: "Implement RAG citation grounding for @mentions",
        description:
          "Parse @doc and @task references in copilot prompts and attach structured citations.",
        status: "IN_PROGRESS",
        priority: "HIGH",
        estimatedHours: 4,
        tags: "ai,rag,backend",
        workspaceId: workspace.id,
        projectId: project.id,
        assigneeId: user.id,
      },
      {
        title: "Design Cmd+K command palette & workspace switcher",
        description:
          "Keyboard-first navigation across docs, tasks, workflows, and workspaces.",
        status: "DONE",
        priority: "MEDIUM",
        estimatedHours: 3,
        tags: "ui,ux",
        workspaceId: workspace.id,
        projectId: project.id,
        assigneeId: user.id,
      },
      {
        title: "Configure Stripe webhook & credit metering",
        description: "Sync subscription tier limits with monthly AI credit usage.",
        status: "TODO",
        priority: "URGENT",
        estimatedHours: 5,
        tags: "billing,saas",
        workspaceId: workspace.id,
        projectId: project.id,
      },
    ],
  });

  await prisma.aiWorkflow.create({
    data: {
      name: "Meeting Notes -> PRD + Tasks",
      description:
        "Converts raw meeting transcripts into a structured PRD summary, prioritized tasks, and follow-up email.",
      promptTemplate:
        "Analyze the following meeting notes and produce: 1) Executive Summary, 2) Actionable Engineering Tasks with priority, 3) Stakeholder Follow-up Email.\n\nNotes:\n{{input}}",
      stepsJson: JSON.stringify([
        "Extract decisions & blockers",
        "Generate structured PRD",
        "Break down into prioritized tasks",
      ]),
      workspaceId: workspace.id,
      createdById: user.id,
    },
  });

  console.log("Seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
