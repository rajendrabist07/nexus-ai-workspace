import { prisma } from "@/lib/prisma/client";
import { deterministicTaskBreakdown } from "@/lib/ai/prompts";
import { generateAiCompletion } from "@/lib/ai/providers";
import { checkAndConsumeCredits } from "@/services/billing.service";
import { logger } from "@/lib/logger";
import type {
  BreakdownGoalInput,
  CreateTaskInput,
  UpdateTaskInput,
} from "@/lib/validations/task";

export async function getTasksByWorkspace(workspaceId: string) {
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

export async function updateTask(input: UpdateTaskInput) {
  const existing = await prisma.task.findFirst({
    where: { id: input.id, workspaceId: input.workspaceId },
  });
  if (!existing) {
    throw new Error("Task not found");
  }

  return prisma.task.update({
    where: { id: existing.id },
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
}

export async function deleteTask(workspaceId: string, taskId: string) {
  return prisma.task.deleteMany({
    where: { id: taskId, workspaceId },
  });
}

export async function orchestrateGoalIntoTasks(
  userId: string,
  input: BreakdownGoalInput,
) {
  const aiResult = await generateAiCompletion({
    model: "nexus-reasoner-1",
    systemPrompt: "Break down the goal into structured engineering tasks.",
    userPrompt: input.goal,
  });

  await checkAndConsumeCredits({
    workspaceId: input.workspaceId,
    userId,
    action: "AI_TASK_BREAKDOWN",
    model: aiResult.model,
    tokens: aiResult.tokens,
    credits: 2,
  });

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
