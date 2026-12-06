import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const workspaces = await getWorkspacesByUserId(user.id);
  const active = workspaces[0];

  return (
    <DashboardShell
      workspaceName={active?.name ?? "Nexus Core"}
      creditsUsed={active?.subscription?.creditsUsed ?? 0}
      monthlyCredits={active?.subscription?.monthlyCredits ?? 250}
      tier={active?.subscription?.tier ?? "FREE"}
      userName={user.name}
      userEmail={user.email}
    >
      {children}
    </DashboardShell>
  );
}
