import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";
import { getDocumentsByWorkspace } from "@/services/document.service";
import { getTasksByWorkspace } from "@/services/task.service";
import { CopilotChat } from "@/components/ai/copilot-chat";

export default async function CopilotPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const workspaces = await getWorkspacesByUserId(user.id);
  const active = workspaces[0];

  if (!active) {
    return (
      <div className="bg-card border-border mx-auto max-w-lg rounded-xl border p-8 text-center">
        <h1 className="text-lg font-semibold">Create a Workspace First</h1>
        <p className="text-muted-foreground mt-2 text-xs">
          AI Copilot operates inside a workspace context.
        </p>
        <Link
          href="/workspace"
          className="bg-primary text-primary-foreground mt-4 inline-block rounded-lg px-4 py-2 text-xs font-semibold"
        >
          Go to Workspaces
        </Link>
      </div>
    );
  }

  const [docs, tasks] = await Promise.all([
    getDocumentsByWorkspace(active.id),
    getTasksByWorkspace(active.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Copilot</h1>
        <p className="text-muted-foreground text-sm">
          Grounded multi-model assistant for {active.name}.
        </p>
      </div>

      <CopilotChat
        workspaceId={active.id}
        docs={docs.map((d) => ({ id: d.id, title: d.title }))}
        tasks={tasks.map((t) => ({ id: t.id, title: t.title }))}
      />
    </div>
  );
}
