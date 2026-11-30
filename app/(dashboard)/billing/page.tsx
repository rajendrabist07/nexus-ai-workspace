import { notFound } from "next/navigation";

import { BillingClient } from "@/components/billing/billing-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { getCreditBalance, getUsageStats } from "@/lib/ai/usage";
import { PLANS } from "@/constants/plans";
import { can } from "@/constants/roles";

export default async function BillingPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const [balance, usage] = await Promise.all([
    getCreditBalance(context.workspace.id),
    getUsageStats(context.workspace.id, 30),
  ]);

  return (
    <BillingClient
      workspaceId={context.workspace.id}
      currentPlan={balance.plan}
      creditsBalance={balance.balance}
      creditsUsed={balance.usedThisMonth}
      creditsResetAt={balance.resetsAt?.toISOString() ?? null}
      canManage={can(context.role, "billing:manage")}
      plans={PLANS}
      usage={usage}
    />
  );
}
