import { prisma } from "@/lib/prisma/client";
import { deterministicTaskBreakdown } from "@/lib/ai/prompts";
import { generateAiCompletion } from "@/lib/ai/providers";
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
      orderBy: [{ createdAt: "desc" }],
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true } },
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

export async function orchestrateGoalIntoTasks(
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

  let aiResult;
  try {
    aiResult = await generateAiCompletion({
      model: "nexus-reasoner-1",
      systemPrompt: "Break down the goal into structured engineering tasks.",
      userPrompt: input.goal,
    });
    await finalizeCredits({
      usageLogId: reservation.id,
      model: aiResult.model,
      tokens: aiResult.tokens,
    });
  } catch (err) {
    await refundCredits({
      workspaceId: input.workspaceId,
      usageLogId: reservation.id,
      credits: cost,
    });
    throw err;
  }

  const subtasks = deterministicTaskBreakdown(input.goal);

  const created = await prisma.$transaction(
    subtasks.map((sub) =>
      prisma.task.create({
        data: {
          workspaceId: input.workspaceId,
          projectId: input.projectId ?? null,
          title: sub.title,
          description: sub.description,
          status: "TODO",
          priority: sub.priority,
          estimatedHours: sub.estimatedHours,
          tags: sub.tags,
          aiGenerated: true,
        },
      }),
    ),
  );

  await prisma.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      userId,
      action: "AI_GOAL_ORCHESTRATED",
      entityType: "Task",
      metadata: JSON.stringify({ goal: input.goal, count: created.length }),
    },
  });

  return created;
}
