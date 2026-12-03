import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth-session";
import { getWorkspacesByUserId } from "@/services/workspace.service";
import { getDocumentsByWorkspace } from "@/services/document.service";
import { SmartDocsEditor } from "@/components/documents/smart-docs-editor";

export default async function DocumentsPage() {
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

  const docs = await getDocumentsByWorkspace(active.id);
  const serializedDocs = docs.map((d) => ({
    id: d.id,
    title: d.title,
    content: d.content,
    version: d.version,
    isPublic: d.isPublic,
    publicSlug: d.publicSlug,
  }));

  const canEdit = active.memberships[0]?.role !== "VIEWER";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Smart Docs</h1>
        <p className="text-muted-foreground text-sm">
          Collaborative knowledge base with inline AI rewrite, summary, and task
          extraction.
        </p>
      </div>

      <SmartDocsEditor
        workspaceId={active.id}
        initialDocs={serializedDocs}
        canEdit={canEdit}
      />
    </div>
  );
}
