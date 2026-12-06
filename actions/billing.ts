"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth-session";
import { updatePlanSchema } from "@/lib/validations/billing";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  resetSandboxUsage,
  upgradeWorkspacePlan,
} from "@/services/billing.service";
import { MESSAGES } from "@/constants/messages";
import { toActionError } from "@/lib/errors";

export async function upgradePlanAction(input: {
  workspaceId: string;
  tier: "FREE" | "PRO" | "ENTERPRISE";
}) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = updatePlanSchema.safeParse(input);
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
      "billing:manage",
    );
    const sub = await upgradeWorkspacePlan(
      parsed.data.workspaceId,
      parsed.data.tier,
      user.id,
    );
    revalidatePath("/", "layout");
    revalidatePath("/settings");
    revalidatePath("/");
    return { success: true, data: sub };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

const resetQuotaSchema = z.object({
  workspaceId: z.string().min(1),
});

export async function resetSandboxQuotaAction(workspaceId: string) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: MESSAGES.AUTH.UNAUTHORIZED };

  const parsed = resetQuotaSchema.safeParse({ workspaceId });
  if (!parsed.success) {
    return { success: false, error: MESSAGES.GENERIC.VALIDATION_FAILED };
  }

  try {
    const sub = await resetSandboxUsage(parsed.data.workspaceId, user.id);
    revalidatePath("/", "layout");
    revalidatePath("/settings");
    revalidatePath("/copilot");
    revalidatePath("/");
    return { success: true, data: sub };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}
