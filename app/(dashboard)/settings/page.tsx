import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth-session";
import {
  getWorkspaceMembers,
  getWorkspacesByUserId,
} from "@/services/workspace.service";
import { getBillingSummary } from "@/services/billing.service";
import { isBillingEnabled } from "@/lib/entitlements";
import { TeamBillingPanel } from "@/components/settings/team-billing-panel";
import type { PlanTierId } from "@/constants/plans";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const workspaces = await getWorkspacesByUserId(user.id);
  const active = workspaces[0];

  if (!active) {
    return (
      <div className="bg-card border-border mx-auto max-w-lg rounded-xl border p-8 text-center">
        <h1 className="text-lg font-semibold">Create a Workspace First</h1>
        <Link
          href="/workspace"
          className="bg-primary text-primary-foreground mt-4 inline-block rounded-lg px-4 py-2 text-xs font-semibold"
        >
          Go to Workspaces
        </Link>
      </div>
    );
  }

  const [{ members, invites }, billing] = await Promise.all([
    getWorkspaceMembers(active.id),
    getBillingSummary(active.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Team &amp; Billing
        </h1>
        <p className="text-muted-foreground text-sm">
          Manage RBAC roles, workspace invitations, subscription tier, and AI
          usage logs for {active.name}.
        </p>
      </div>

      <TeamBillingPanel
        workspaceId={active.id}
        currentRole={active.memberships[0]?.role ?? "VIEWER"}
        currentTier={(billing.subscription.tier as PlanTierId) ?? "FREE"}
        creditsUsed={billing.subscription.creditsUsed}
        monthlyCredits={billing.subscription.monthlyCredits}
        members={members}
        invites={invites}
        usageLogs={billing.logs}
        billingEnabled={isBillingEnabled()}
      />
    </div>
  );
}
