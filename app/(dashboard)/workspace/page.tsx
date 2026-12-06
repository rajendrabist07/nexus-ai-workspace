import { redirect } from "next/navigation";
import Link from "next/link";
import { FileText, CheckSquare, Users, Layers } from "lucide-react";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";
import { CreateWorkspaceForm } from "@/components/workspace/create-workspace-form";

export default async function WorkspacePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const workspaces = await getWorkspacesByUserId(user.id);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header>
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Multi-Tenant Organizations
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          Your Workspaces
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Signed in as {user.name ?? user.email}. Create or manage isolated team
          workspaces.
        </p>
      </header>

      <CreateWorkspaceForm />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Active Workspaces</h2>

        {workspaces.length === 0 ? (
          <div className="bg-card border-border rounded-xl border p-8 text-center">
            <Layers className="text-muted-foreground mx-auto h-8 w-8" />
            <p className="mt-3 text-sm font-medium">No workspaces yet</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Create your first workspace above to unlock Docs, Tasks, and AI
              Copilot.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {workspaces.map((workspace) => (
              <div
                key={workspace.id}
                className="bg-card border-border hover:border-brand/60 flex flex-col justify-between rounded-xl border p-5 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold">
                        {workspace.name}
                      </h3>
                      <p className="text-muted-foreground font-mono text-xs">
                        /{workspace.slug}
                      </p>
                    </div>
                    <span className="border-border bg-secondary text-brand rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold">
                      {workspace.memberships[0]?.role ?? "MEMBER"}
                    </span>
                  </div>
                  {workspace.description && (
                    <p className="text-muted-foreground mt-2 text-xs">
                      {workspace.description}
                    </p>
                  )}
                </div>

                <div className="border-border mt-4 flex items-center justify-between border-t pt-3 text-xs">
                  <div className="text-muted-foreground flex items-center gap-4">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {workspace._count.documents}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckSquare className="h-3.5 w-3.5" />
                      {workspace._count.tasks}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {workspace._count.memberships}
                    </span>
                  </div>
                  <Link
                    href="/settings"
                    className="text-brand font-medium hover:underline"
                  >
                    Settings
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
