import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Sidebar from "@/components/layout/sidebar";
import Navbar from "@/components/layout/navbar";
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
    <div className="bg-background text-foreground flex min-h-screen">
      <Sidebar
        workspaceName={active?.name ?? "Nexus Core"}
        creditsUsed={active?.subscription?.creditsUsed ?? 0}
        monthlyCredits={active?.subscription?.monthlyCredits ?? 250}
        tier={active?.subscription?.tier ?? "FREE"}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar userName={user.name} userEmail={user.email} />
        <main className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
