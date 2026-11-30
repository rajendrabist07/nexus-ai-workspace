import { redirect } from "next/navigation";

import Sidebar from "@/components/layout/sidebar";
import Navbar from "@/components/layout/navbar";
import { getSession } from "@/lib/auth/session";
import { getWorkspaceContext, type ResolvedWorkspaceContext } from "@/lib/workspace/context";
import { listUserWorkspaces } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const context: ResolvedWorkspaceContext | null = await getWorkspaceContext();
  const workspaces = await listUserWorkspaces(session.user.id);

  let plan: "FREE" | "PRO" | "ENTERPRISE" = "FREE";
  let creditsBalance = 0;
  if (context) {
    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId: context.workspace.id },
      select: { plan: true, creditsBalance: true },
    });
    plan = subscription?.plan ?? "FREE";
    creditsBalance = subscription?.creditsBalance ?? 0;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        workspace={context?.workspace ?? null}
        role={context?.role ?? null}
        workspaces={workspaces.map((w) => ({
          id: w.workspace.id,
          name: w.workspace.name,
          slug: w.workspace.slug,
          role: w.role,
        }))}
        user={{
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image,
        }}
      />

      <main className="flex flex-1 flex-col">
        <Navbar
          workspace={context?.workspace ?? null}
          user={{
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
            image: session.user.image,
          }}
          plan={plan}
          creditsBalance={creditsBalance}
        />

        <section className="flex-1 overflow-auto bg-zinc-100 p-8">{children}</section>
      </main>
    </div>
  );
}
