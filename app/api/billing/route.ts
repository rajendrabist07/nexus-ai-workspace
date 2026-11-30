import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { AppError } from "@/lib/errors";
import {
  getOrCreateSubscription,
  ensureMonthlyReset,
} from "@/lib/ai/usage";
import { selectPlan } from "@/app/actions/billing";
import { PLANS } from "@/constants/plans";
import { selectPlanSchema } from "@/lib/validations/billing";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/billing?workspaceId=... — subscription + plan catalog. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "billing:read");

    const subscription = await ensureMonthlyReset(
      await getOrCreateSubscription(workspaceId),
    );

    return ok({
      subscription: {
        plan: subscription.plan,
        status: subscription.status,
        creditsBalance: subscription.creditsBalance,
        creditsUsedThisMonth: subscription.creditsUsedThisMonth,
        creditsResetAt: subscription.creditsResetAt,
        billingInterval: subscription.billingInterval,
        hasStripeCustomer: Boolean(subscription.stripeCustomerId),
        hasRazorpayCustomer: Boolean(subscription.razorpayCustomerId),
      },
      plans: PLANS,
    });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/billing?workspaceId=... — switch the subscription plan. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, selectPlanSchema);
    const result = await selectPlan(workspaceId, input);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
