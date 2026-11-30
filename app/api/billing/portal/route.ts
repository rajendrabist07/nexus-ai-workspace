import {
  requireUserFromRequest,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/**
 * POST /api/billing/portal?workspaceId=... — open the Stripe billing portal.
 *
 * When `STRIPE_SECRET_KEY` is configured, this creates (or reuses) a Stripe
 * customer for the workspace and returns a one-time billing-portal URL. When
 * Stripe is not configured, it returns a clear, graceful message rather than
 * failing — consistent with the offline AI fallback philosophy.
 */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "billing:manage");

    if (!env.STRIPE_SECRET_KEY) {
      return ok(
        { configured: false, message: "Stripe billing is not configured." },
        { status: 200 },
      );
    }

    const Stripe = (await import("stripe")).default;
    const stripe = new Stripe(env.STRIPE_SECRET_KEY);
    const returnUrl = `${env.BETTER_AUTH_URL}/billing`;

    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId },
    });

    let customerId = subscription?.stripeCustomerId ?? undefined;
    if (!customerId) {
      const customer = await stripe.customers.create({
        metadata: { workspaceId },
      });
      customerId = customer.id;
      if (subscription) {
        await prisma.subscription.update({
          where: { workspaceId },
          data: { stripeCustomerId: customerId },
        });
      }
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return ok({ configured: true, url: session.url });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
