import {
  requireUserFromRequest,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { AppError } from "@/lib/errors";
import {
  getCreditBalance,
  getUsageStats,
  PLAN_MONTHLY_CREDITS,
} from "@/lib/ai/usage";
import { usageQuerySchema } from "@/lib/validations/billing";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/usage?workspaceId=... — credit balance + usage statistics. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "billing:read");

    const url = new URL(request.url);
    const parsed = usageQuerySchema.safeParse({
      days: url.searchParams.get("days") ?? undefined,
    });
    const days = parsed.success ? parsed.data.days : 30;

    const [balance, stats] = await Promise.all([
      getCreditBalance(workspaceId),
      getUsageStats(workspaceId, days),
    ]);

    return ok({
      balance,
      planCredits: PLAN_MONTHLY_CREDITS,
      stats,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
