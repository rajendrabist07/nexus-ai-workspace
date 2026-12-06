import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";
import { CreateWorkspaceForm } from "@/components/workspace/create-workspace-form";
import { WorkspaceList } from "@/components/workspace/workspace-list";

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
        <WorkspaceList workspaces={workspaces} />
      </section>
    </div>
  );
}
