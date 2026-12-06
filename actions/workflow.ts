"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  createWorkflowSchema,
  runWorkflowSchema,
  type WorkflowStep,
} from "@/lib/validations/workflow";
import { requireWorkspacePermission } from "@/services/authz.service";
import { createWorkflow, executeWorkflow } from "@/services/workflow.service";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import { apiConfig } from "@/config/api";
import { MESSAGES } from "@/constants/messages";
import { toActionError } from "@/lib/errors";

export async function createWorkflowAction(input: {
  workspaceId: string;
  name: string;
  description: string;
  promptTemplate: string;
  steps: WorkflowStep[];
  isShared?: boolean;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = createWorkflowSchema.safeParse(input);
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
    const wf = await createWorkflow(user.id, parsed.data);
    revalidatePath("/", "layout");
    revalidatePath("/workflows");
    return { success: true, data: wf };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

export async function runWorkflowAction(input: {
  workspaceId: string;
  workflowId: string;
  input: string;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = runWorkflowSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  const userRate = await checkRateLimitWithPolicy(
    `ai:workflow:${user.id}`,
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
    const result = await executeWorkflow(user.id, parsed.data);
    revalidatePath("/", "layout");
    revalidatePath("/workflows");
    revalidatePath("/settings");
    revalidatePath("/");
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}
