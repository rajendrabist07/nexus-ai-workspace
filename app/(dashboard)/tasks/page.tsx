import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";
import { getTasksByWorkspace } from "@/services/task.service";
import { TaskBoard } from "@/components/tasks/task-board";

export default async function TasksPage() {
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

  const tasks = await getTasksByWorkspace(active.id);

  const canEdit = active.memberships[0]?.role !== "VIEWER";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Task Orchestrator
        </h1>
        <p className="text-muted-foreground text-sm">
          Kanban execution board with AI-powered goal breakdown and effort
          estimates.
        </p>
      </div>

      <TaskBoard
        workspaceId={active.id}
        initialTasks={tasks}
        canEdit={canEdit}
      />
    </div>
  );
}
