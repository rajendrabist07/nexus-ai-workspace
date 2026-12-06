"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  breakdownGoalSchema,
  commitOrchestratedTasksSchema,
  createTaskSchema,
  deleteTaskSchema,
  updateTaskSchema,
  type CommitOrchestratedTasksInput,
  type CreateTaskInput,
  type UpdateTaskInput,
} from "@/lib/validations/task";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  commitOrchestratedTasks,
  createTask,
  deleteTask,
  orchestrateGoalIntoTasks,
  previewGoalBreakdown,
  updateTask,
} from "@/services/task.service";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import { apiConfig } from "@/config/api";
import { MESSAGES } from "@/constants/messages";
import { toActionError } from "@/lib/errors";

export async function createTaskAction(input: CreateTaskInput) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const task = await createTask(user.id, parsed.data);
    revalidatePath("/", "layout");
    revalidatePath("/tasks");
    revalidatePath("/copilot");
    revalidatePath("/");
    return { success: true, data: task };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function updateTaskAction(input: UpdateTaskInput) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const task = await updateTask(parsed.data, user.id);
    revalidatePath("/", "layout");
    revalidatePath("/tasks");
    revalidatePath("/copilot");
    revalidatePath("/");
    return { success: true, data: task };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function deleteTaskAction(workspaceId: string, taskId: string) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = deleteTaskSchema.safeParse({ workspaceId, id: taskId });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    await deleteTask(parsed.data.workspaceId, parsed.data.id, user.id);
    revalidatePath("/", "layout");
    revalidatePath("/tasks");
    revalidatePath("/copilot");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function previewGoalBreakdownAction(input: {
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
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  const userRate = await checkRateLimitWithPolicy(
    `ai:tasks:${user.id}`,
    apiConfig.rateLimit.aiRequestsPerMinute,
    60_000,
    "open",
  );
  const wsRate = await checkRateLimitWithPolicy(
    `ai:ws:${parsed.data.workspaceId}`,
    apiConfig.rateLimit.aiRequestsPerMinute * 2,
    60_000,
    "open",
  );
  if (!userRate.allowed || !wsRate.allowed) {
    return { success: false, error: MESSAGES.AI.RATE_LIMITED };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "ai:execute",
    );
    const preview = await previewGoalBreakdown(user.id, parsed.data);
    return { success: true, data: preview };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function commitOrchestratedTasksAction(
  input: CommitOrchestratedTasksInput,
) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = commitOrchestratedTasksSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "content:write",
    );
    const tasks = await commitOrchestratedTasks(user.id, parsed.data);
    revalidatePath("/", "layout");
    revalidatePath("/tasks");
    revalidatePath("/copilot");
    revalidatePath("/");
    return { success: true, data: tasks };
  } catch (error) {
    return { success: false, error: toActionError(error) };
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
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  const userRate = await checkRateLimitWithPolicy(
    `ai:tasks:${user.id}`,
    apiConfig.rateLimit.aiRequestsPerMinute,
    60_000,
    "open",
  );
  const wsRate = await checkRateLimitWithPolicy(
    `ai:ws:${parsed.data.workspaceId}`,
    apiConfig.rateLimit.aiRequestsPerMinute * 2,
    60_000,
    "open",
  );
  if (!userRate.allowed || !wsRate.allowed) {
    return { success: false, error: MESSAGES.AI.RATE_LIMITED };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "ai:execute",
    );
    const tasks = await orchestrateGoalIntoTasks(user.id, parsed.data);
    revalidatePath("/", "layout");
    revalidatePath("/tasks");
    revalidatePath("/copilot");
    revalidatePath("/");
    return { success: true, data: tasks };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}
