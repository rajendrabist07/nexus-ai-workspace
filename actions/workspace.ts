"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import {
  createWorkspaceSchema,
  inviteMemberSchema,
} from "@/lib/validations/workspace";
import { requireWorkspacePermission, requireWorkspaceRole } from "@/services/authz.service";
import {
  clearWorkspaceActivityLogs,
  createWorkspaceForUser,
  deleteActivityLog,
  deleteWorkspace,
  getWorkspaceBySlug,
  inviteWorkspaceMember,
} from "@/services/workspace.service";
import { resetDemoWorkspaceData } from "@/services/seed.service";
import { MESSAGES } from "@/constants/messages";

export async function createWorkspaceAction(input: {
  name: string;
  slug: string;
  description?: string;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };
  }

  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? MESSAGES.GENERIC.VALIDATION_FAILED,
    };
  }

  const existing = await getWorkspaceBySlug(parsed.data.slug);
  if (existing) {
    return { success: false, error: MESSAGES.WORKSPACE.SLUG_TAKEN };
  }

  const workspace = await createWorkspaceForUser(user.id, parsed.data);
  revalidatePath("/", "layout");
  revalidatePath("/workspace");
  revalidatePath("/");
  return { success: true, data: workspace };
}

export async function inviteMemberAction(input: {
  workspaceId: string;
  email: string;
  role: "ADMIN" | "MEMBER" | "VIEWER";
}) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };
  }

  const parsed = inviteMemberSchema.safeParse(input);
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
      "members:manage",
    );
    const invite = await inviteWorkspaceMember(
      parsed.data.workspaceId,
      user.id,
      parsed.data.email,
      parsed.data.role,
    );
    revalidatePath("/settings");
    return { success: true, data: invite };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

const resetDemoSchema = z.object({
  workspaceId: z.string().min(1),
});

export async function resetDemoDataAction(workspaceId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };
  }
  const parsed = resetDemoSchema.safeParse({ workspaceId });
  if (!parsed.success) {
    return { success: false, error: MESSAGES.GENERIC.VALIDATION_FAILED };
  }

  try {
    await requireWorkspaceRole(user.id, parsed.data.workspaceId, "OWNER");
    await resetDemoWorkspaceData(parsed.data.workspaceId, user.id);
    revalidatePath("/", "layout");
    revalidatePath("/");
    revalidatePath("/documents");
    revalidatePath("/tasks");
    revalidatePath("/workflows");
    revalidatePath("/settings");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

const deleteWorkspaceSchema = z.object({
  workspaceId: z.string().min(1),
});

export async function deleteWorkspaceAction(workspaceId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };
  }

  const parsed = deleteWorkspaceSchema.safeParse({ workspaceId });
  if (!parsed.success) {
    return { success: false, error: MESSAGES.GENERIC.VALIDATION_FAILED };
  }

  try {
    await deleteWorkspace(user.id, parsed.data.workspaceId);
    revalidatePath("/", "layout");
    revalidatePath("/workspace");
    revalidatePath("/settings");
    revalidatePath("/documents");
    revalidatePath("/tasks");
    revalidatePath("/copilot");
    revalidatePath("/workflows");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

const activityLogSchema = z.object({
  workspaceId: z.string().min(1),
  logId: z.string().min(1),
});

export async function deleteActivityLogAction(
  workspaceId: string,
  logId: string,
) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };
  }

  const parsed = activityLogSchema.safeParse({ workspaceId, logId });
  if (!parsed.success) {
    return { success: false, error: MESSAGES.GENERIC.VALIDATION_FAILED };
  }

  try {
    await deleteActivityLog(
      user.id,
      parsed.data.workspaceId,
      parsed.data.logId,
    );
    revalidatePath("/", "layout");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}

export async function clearActivityLogsAction(workspaceId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };
  }

  const parsed = deleteWorkspaceSchema.safeParse({ workspaceId });
  if (!parsed.success) {
    return { success: false, error: MESSAGES.GENERIC.VALIDATION_FAILED };
  }

  try {
    await clearWorkspaceActivityLogs(user.id, parsed.data.workspaceId);
    revalidatePath("/", "layout");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : MESSAGES.AUTH.FORBIDDEN,
    };
  }
}
