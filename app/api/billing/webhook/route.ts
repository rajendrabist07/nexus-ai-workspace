import { ok, fail, methodNotAllowed } from "@/lib/http";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * POST /api/billing/webhook — Stripe webhook receiver.
 *
 * Verifies the request signature with `STRIPE_WEBHOOK_SECRET` and applies
 * subscription changes from `checkout.session.completed`. When Stripe is not
 * configured, it returns a clear, graceful response.
 */
export async function POST(request: Request) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return ok(
      { received: false, message: "Stripe webhooks are not configured." },
      { status: 200 },
    );
  }

  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
      return fail(new Error("Missing stripe-signature header."));
    }

    const rawBody = await request.text();
    const Stripe = (await import("stripe")).default;
    const stripe = new Stripe(env.STRIPE_SECRET_KEY || "");

    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as {
        id?: string;
        customer?: string;
        subscription?: string;
        metadata?: { workspaceId?: string; plan?: string };
      };
      const workspaceId = session.metadata?.workspaceId;
      const plan = session.metadata?.plan;

      if (workspaceId && plan) {
        await prisma.subscription.update({
          where: { workspaceId },
          data: {
            plan: plan.toUpperCase() as
              | "FREE"
              | "PRO"
              | "ENTERPRISE",
            status: "ACTIVE",
            stripeCustomerId: session.customer ?? null,
            stripeSubscriptionId: session.subscription ?? null,
          },
        });
        logger.info("Stripe checkout completed", { workspaceId, plan });
      }
    }

    return ok({ received: true, type: event.type });
  } catch (error) {
    logger.error("Stripe webhook verification failed", { error: String(error) });
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
