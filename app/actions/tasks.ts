"use server";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import { MESSAGES } from "@/constants/messages";
import {
  createTaskSchema,
  moveTaskSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type MoveTaskInput,
  type UpdateTaskInput,
} from "@/lib/validations/task";

/**
 * Task server actions: Kanban-friendly create/update/move/delete with
 * project scoping (IDOR-safe) and assignee validation.
 */

const TASK_SELECT = {
  id: true,
  workspaceId: true,
  projectId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  assigneeId: true,
  tags: true,
  aiGenerated: true,
  estimate: true,
  order: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
} as const;

type TaskResult = {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: Date | null;
  assigneeId: string | null;
  tags: string[];
  aiGenerated: boolean;
  estimate: number | null;
  order: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

async function assertProjectInWorkspace(workspaceId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });
  if (!project) throw AppError.notFound(MESSAGES.project.notFound);
}

async function assertAssigneeInWorkspace(
  workspaceId: string,
  assigneeId?: string,
) {
  if (!assigneeId) return;
  const membership = await prisma.workspaceMember.findFirst({
    where: { workspaceId, userId: assigneeId },
    select: { id: true },
  });
  if (!membership) {
    throw AppError.validation("Assignee is not a member of this workspace.");
  }
}

/** Create a task. Requires `task:write`. */
export async function createTask(
  workspaceId: string,
  input: CreateTaskInput,
): Promise<TaskResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "task:write");

  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid task input.", parsed.error.issues);
  }
  const {
    title,
    description,
    projectId,
    status,
    priority,
    dueDate,
    assigneeId,
    tags,
    estimate,
    order,
  } = parsed.data;

  await assertProjectInWorkspace(workspaceId, projectId);
  await assertAssigneeInWorkspace(workspaceId, assigneeId ?? undefined);

  const task = await prisma.task.create({
    data: {
      workspaceId,
      projectId,
      title,
      description: description ?? null,
      status,
      priority,
      dueDate: dueDate ? new Date(dueDate) : null,
      assigneeId: assigneeId ?? null,
      tags,
      estimate: estimate ?? null,
      order,
      createdBy: session.user.id,
    },
    select: TASK_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "task.created",
    targetType: "task",
    targetId: task.id,
  });

  return task as TaskResult;
}

/** Update task fields. Requires `task:write`. */
export async function updateTask(
  workspaceId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "task:write");

  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid task input.", parsed.error.issues);
  }
  const { description, status, priority, dueDate, assigneeId, tags, estimate, order } =
    parsed.data;

  await assertAssigneeInWorkspace(
    workspaceId,
    assigneeId ?? undefined,
  );

  const task = await prisma.task.update({
    where: { id: taskId },
    data: {
      ...(description !== undefined ? { description } : {}),
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}),
      ...(assigneeId !== undefined ? { assigneeId: assigneeId ?? null } : {}),
      ...(tags ? { tags } : {}),
      ...(estimate !== undefined ? { estimate } : {}),
      ...(order !== undefined ? { order } : {}),
    },
    select: TASK_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "task.updated",
    targetType: "task",
    targetId: taskId,
  });

  return task as TaskResult;
}

/** Move a task between statuses / reorder. Requires `task:write`. */
export async function moveTask(
  workspaceId: string,
  taskId: string,
  input: MoveTaskInput,
): Promise<TaskResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "task:write");

  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid move input.", parsed.error.issues);
  }

  const task = await prisma.task.update({
    where: { id: taskId },
    data: { status: parsed.data.status, order: parsed.data.order },
    select: TASK_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "task.moved",
    targetType: "task",
    targetId: taskId,
    metadata: { status: parsed.data.status },
  });

  return task as TaskResult;
}

/** Delete a task. Requires `task:delete`. */
export async function deleteTask(
  workspaceId: string,
  taskId: string,
): Promise<void> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "task:delete");

  await prisma.task.delete({ where: { id: taskId } });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "task.deleted",
    targetType: "task",
    targetId: taskId,
  });
}
