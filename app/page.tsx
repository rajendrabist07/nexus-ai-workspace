import { DashboardShell } from "@/components/layout/dashboard-shell";
import { MarketingView } from "@/components/marketing/marketing-view";
import { OverviewView } from "@/components/dashboard/overview-view";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";

export default async function RootPage() {
  const user = await getCurrentUser();

  if (!user) {
    return <MarketingView />;
  }

  const workspaces = await getWorkspacesByUserId(user.id);
  const active = workspaces[0] ?? null;

  return (
    <DashboardShell
      workspaceName={active?.name ?? "Nexus Core"}
      creditsUsed={active?.subscription?.creditsUsed ?? 0}
      monthlyCredits={active?.subscription?.monthlyCredits ?? 250}
      tier={active?.subscription?.tier ?? "FREE"}
      userName={user.name}
      userEmail={user.email}
    >
      <OverviewView activeWorkspace={active} />
    </DashboardShell>
  );
}
