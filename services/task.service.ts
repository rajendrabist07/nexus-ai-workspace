import { prisma } from "@/lib/prisma/client";
import {
  buildTaskBreakdownPrompt,
  deterministicTaskBreakdown,
  orchestratedTasksSchema,
} from "@/lib/ai/prompts";
import { generateAiCompletion, resolveAiProvider } from "@/lib/ai/providers";
import {
  finalizeCredits,
  refundCredits,
  reserveCredits,
} from "@/services/billing.service";
import { requireWorkspaceRole } from "@/services/authz.service";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type {
  BreakdownGoalInput,
  CommitOrchestratedTasksInput,
  CreateTaskInput,
  UpdateTaskInput,
} from "@/lib/validations/task";

export async function getTasksByWorkspace(
  workspaceId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "VIEWER");
  }
  try {
    return await prisma.task.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true } },
        sourceDoc: { select: { id: true, title: true } },
      },
    });
  } catch (error) {
    logger.warn("Failed to fetch tasks", "task.service", {
      error: String(error),
    });
    return [];
  }
}

export async function createTask(userId: string, input: CreateTaskInput) {
  await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");

  const task = await prisma.task.create({
    data: {
      workspaceId: input.workspaceId,
      projectId: input.projectId ?? null,
      title: input.title,
      description: input.description ?? null,
      status: input.status,
      priority: input.priority,
      estimatedHours: input.estimatedHours ?? null,
      tags: input.tags ?? "",
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
    },
  });

  await prisma.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      userId,
      action: "TASK_CREATED",
      entityType: "Task",
      entityId: task.id,
      metadata: JSON.stringify({ title: task.title, priority: task.priority }),
    },
  });

  return task;
}

export async function updateTask(input: UpdateTaskInput, userId?: string) {
  if (userId) {
    await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");
  }

  const existing = await prisma.task.findFirst({
    where: { id: input.id, workspaceId: input.workspaceId },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", 404, "Task not found");
  }

  const result = await prisma.task.updateMany({
    where: { id: input.id, workspaceId: input.workspaceId },
    data: {
      title: input.title ?? existing.title,
      description:
        input.description !== undefined
          ? input.description
          : existing.description,
      status: input.status ?? existing.status,
      priority: input.priority ?? existing.priority,
      estimatedHours:
        input.estimatedHours !== undefined
          ? input.estimatedHours
          : existing.estimatedHours,
      tags: input.tags ?? existing.tags,
      sortOrder:
        input.sortOrder !== undefined ? input.sortOrder : existing.sortOrder,
    },
  });

  if (result.count !== 1) {
    throw new AppError("NOT_FOUND", 404, "Task not found");
  }

  const updated = await prisma.task.findFirst({
    where: { id: input.id, workspaceId: input.workspaceId },
  });
  if (!updated) {
    throw new AppError("NOT_FOUND", 404, "Task not found");
  }
  return updated;
}

export async function deleteTask(
  workspaceId: string,
  taskId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "MEMBER");
  }
  const res = await prisma.task.deleteMany({
    where: { id: taskId, workspaceId },
  });
  if (res.count === 0) {
    throw new AppError("NOT_FOUND", 404, "Task not found");
  }
  return res;
}

function parseOrchestratedJson(raw: string) {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const parsedJson = JSON.parse(cleaned) as unknown;
  return orchestratedTasksSchema.safeParse(parsedJson);
}

export async function previewGoalBreakdown(
  userId: string,
  input: BreakdownGoalInput,
) {
  await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");

  const cost = 2;
  const reservation = await reserveCredits({
    workspaceId: input.workspaceId,
    userId,
    action: "AI_TASK_BREAKDOWN",
    model: "nexus-reasoner-1",
    credits: cost,
  });

  const provider = resolveAiProvider("nexus-reasoner-1");
  let engineLabel = "Deterministic demo engine";
  let providerName = provider.name;

  try {
    if (provider.name === "deterministic") {
      const fallback = deterministicTaskBreakdown(input.goal);
      await finalizeCredits({
        workspaceId: input.workspaceId,
        usageLogId: reservation.id,
        model: engineLabel,
        tokens: 180,
      });
      return {
        tasks: fallback.map((t) => ({
          title: t.title,
          description: t.description,
          priority: t.priority,
          effortHours: t.estimatedHours,
          order: t.order,
        })),
        provider: providerName,
        engineLabel,
      };
    }

    const { system, user } = buildTaskBreakdownPrompt(input.goal);
    let totalTokens = 0;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const aiResult = await generateAiCompletion({
        model: "nexus-reasoner-1",
        systemPrompt:
          attempt === 0
            ? system
            : `${system} Previous output failed JSON schema validation. Return ONLY valid JSON.`,
        userPrompt: user,
        jsonMode: true,
      });
      totalTokens += aiResult.tokens;
      engineLabel = aiResult.engineLabel;
      providerName = aiResult.provider;

      try {
        const validated = parseOrchestratedJson(aiResult.content);
        if (validated.success) {
          await finalizeCredits({
            workspaceId: input.workspaceId,
            usageLogId: reservation.id,
            model: engineLabel,
            tokens: totalTokens,
          });
          return {
            tasks: validated.data.tasks,
            provider: providerName,
            engineLabel,
          };
        }
      } catch {
        // retry once
      }
    }

    const fallback = deterministicTaskBreakdown(input.goal);
    await finalizeCredits({
      workspaceId: input.workspaceId,
      usageLogId: reservation.id,
      model: "Deterministic demo engine (fallback)",
      tokens: totalTokens || 180,
    });
    return {
      tasks: fallback.map((t) => ({
        title: t.title,
        description: t.description,
        priority: t.priority,
        effortHours: t.estimatedHours,
        order: t.order,
      })),
      provider: "deterministic" as const,
      engineLabel: "Deterministic demo engine (fallback)",
    };
  } catch (err) {
    await refundCredits({
      workspaceId: input.workspaceId,
      usageLogId: reservation.id,
      credits: cost,
    });
    throw err;
  }
}

export async function commitOrchestratedTasks(
  userId: string,
  input: CommitOrchestratedTasksInput,
) {
  await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");

  let verifiedSourceDocId: string | null = null;
  const existingTitles = new Set<string>();

  if (input.sourceDocId) {
    const doc = await prisma.document.findFirst({
      where: {
        id: input.sourceDocId,
        workspaceId: input.workspaceId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!doc) {
      throw new AppError("NOT_FOUND", 404, "Source document not found");
    }
    verifiedSourceDocId = doc.id;

    const existing = await prisma.task.findMany({
      where: { workspaceId: input.workspaceId, sourceDocId: doc.id },
      select: { title: true },
    });
    for (const row of existing) {
      existingTitles.add(row.title.trim().toLowerCase());
    }
  }

  const sorted = [...input.tasks]
    .sort((a, b) => a.order - b.order)
    .filter((sub) => !existingTitles.has(sub.title.trim().toLowerCase()));

  if (sorted.length === 0) {
    return [];
  }

  const created = await prisma.$transaction(
    sorted.map((sub, idx) =>
      prisma.task.create({
        data: {
          workspaceId: input.workspaceId,
          projectId: input.projectId ?? null,
          sourceDocId: verifiedSourceDocId,
          sourceExcerpt: sub.sourceExcerpt ?? null,
          title: sub.title,
          description: sub.description,
          status: "TODO",
          priority: sub.priority,
          estimatedHours: sub.effortHours,
          sortOrder: Date.now() + idx,
          tags: verifiedSourceDocId ? "doc-extracted" : "ai-orchestrated",
          aiGenerated: true,
        },
        include: {
          sourceDoc: { select: { id: true, title: true } },
        },
      }),
    ),
  );

  await prisma.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      userId,
      action: verifiedSourceDocId
        ? "DOC_TASKS_EXTRACTED"
        : "AI_GOAL_ORCHESTRATED",
      entityType: "Task",
      metadata: JSON.stringify({
        goal: input.goal,
        sourceDocId: verifiedSourceDocId,
        count: created.length,
      }),
    },
  });

  return created;
}

export async function orchestrateGoalIntoTasks(
  userId: string,
  input: BreakdownGoalInput,
) {
  const preview = await previewGoalBreakdown(userId, input);
  return commitOrchestratedTasks(userId, {
    workspaceId: input.workspaceId,
    projectId: input.projectId ?? null,
    goal: input.goal,
    tasks: preview.tasks,
  });
}
