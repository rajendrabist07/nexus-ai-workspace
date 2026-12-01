"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  createWorkflowSchema,
  runWorkflowSchema,
} from "@/lib/validations/workflow";
import { requireWorkspacePermission } from "@/services/authz.service";
import { createWorkflow, executeWorkflow } from "@/services/workflow.service";
import { MESSAGES } from "@/constants/messages";

export async function createWorkflowAction(input: {
  workspaceId: string;
  name: string;
  description: string;
  promptTemplate: string;
  steps: string[];
  isShared?: boolean;
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = createWorkflowSchema.safeParse(input);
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
    const wf = await createWorkflow(user.id, parsed.data);
    revalidatePath("/workflows");
    return { success: true, data: wf };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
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
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  try {
    await requireWorkspacePermission(
      user.id,
      parsed.data.workspaceId,
      "ai:execute",
    );
    const result = await executeWorkflow(user.id, parsed.data);
    revalidatePath("/workflows");
    revalidatePath("/settings");
    return { success: true, data: result };
  } catch (error) {
    const msg = error instanceof Error ? error.message : MESSAGES.GENERIC.SERVER_ERROR;
    return {
      success: false,
      error: msg === "QUOTA_EXCEEDED" ? MESSAGES.AI.QUOTA_EXCEEDED : msg,
    };
  }
}
