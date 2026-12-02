import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";
import { getWorkflowsByWorkspace } from "@/services/workflow.service";
import { WorkflowStudio } from "@/components/workflows/workflow-studio";

export default async function WorkflowsPage() {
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

  const workflows = await getWorkflowsByWorkspace(active.id, user.id);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workflow Studio</h1>
        <p className="text-muted-foreground text-sm">
          Build and run reusable prompt chains across your workspace.
        </p>
      </div>

      <WorkflowStudio workspaceId={active.id} initialWorkflows={workflows} />
    </div>
  );
}
