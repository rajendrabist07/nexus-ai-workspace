"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  breakdownGoalSchema,
  createTaskSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
} from "@/lib/validations/task";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  createTask,
  deleteTask,
  orchestrateGoalIntoTasks,
  updateTask,
} from "@/services/task.service";
import { MESSAGES } from "@/constants/messages";

export async function createTaskAction(input: CreateTaskInput) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const task = await createTask(user.id, parsed.data);
    revalidatePath("/tasks");
    revalidatePath("/");
    return { success: true, data: task };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

export async function updateTaskAction(input: UpdateTaskInput) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const task = await updateTask(parsed.data);
    revalidatePath("/tasks");
    revalidatePath("/");
    return { success: true, data: task };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

export async function deleteTaskAction(workspaceId: string, taskId: string) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  try {
    await requireWorkspacePermission(user.id, workspaceId, "content:write");
    await deleteTask(workspaceId, taskId);
    revalidatePath("/tasks");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

export async function breakdownGoalAction(input: {
  workspaceId: string;
  goal: string;
  projectId?: string | null;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = breakdownGoalSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "ai:execute",
    );
    const tasks = await orchestrateGoalIntoTasks(user.id, parsed.data);
    revalidatePath("/tasks");
    revalidatePath("/");
    return { success: true, data: tasks };
  } catch (error) {
    const msg = error instanceof Error ? error.message : MESSAGES.GENERIC.SERVER_ERROR;
    return {
      success: false,
      error: msg === "QUOTA_EXCEEDED" ? MESSAGES.AI.QUOTA_EXCEEDED : msg,
    };
  }
}
