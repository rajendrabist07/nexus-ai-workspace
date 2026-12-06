"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckSquare,
  FileText,
  Loader2,
  Settings,
  Trash2,
  Users,
} from "lucide-react";
import { deleteWorkspaceAction } from "@/actions/workspace";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  memberships: Array<{ role: string }>;
  _count: {
    documents: number;
    tasks: number;
    memberships: number;
  };
}

interface WorkspaceListProps {
  workspaces: WorkspaceSummary[];
}

export function WorkspaceList({ workspaces }: WorkspaceListProps) {
  const router = useRouter();
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const items = workspaces.filter((w) => !deletedIds.includes(w.id));

  function handleDelete(workspaceId: string) {
    setError(null);
    setConfirmingId(null);
    setDeletingId(workspaceId);
    setDeletedIds((prev) => (prev.includes(workspaceId) ? prev : [...prev, workspaceId]));

    startTransition(async () => {
      const res = await deleteWorkspaceAction(workspaceId);
      setDeletingId(null);
      if (!res.success) {
        setDeletedIds((prev) => prev.filter((id) => id !== workspaceId));
        setError(res.error ?? "Failed to delete workspace.");
        return;
      }
      router.refresh();
    });
  }

  if (items.length === 0) {
    return (
      <div className="border-border bg-card rounded-xl border p-8 text-center">
        <Building2 className="text-muted-foreground mx-auto mb-3 h-8 w-8" />
        <h3 className="text-base font-semibold">No workspaces remaining</h3>
        <p className="text-muted-foreground mt-1 text-sm">
          Create a new workspace above to start organizing documents, tasks, and AI workflows.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-4 py-3 text-sm"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((workspace) => {
          const role = workspace.memberships[0]?.role ?? "VIEWER";
          const isOwner = role === "OWNER";
          const isConfirming = confirmingId === workspace.id;
          const isDeleting = deletingId === workspace.id || (isPending && deletingId === workspace.id);

          return (
            <div
              key={workspace.id}
              data-testid={`workspace-card-${workspace.id}`}
              className="border-border bg-card flex flex-col justify-between rounded-xl border p-5 shadow-xs transition hover:border-primary/40"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold">{workspace.name}</h3>
                    <p className="text-muted-foreground truncate text-xs font-mono">
                      /{workspace.slug}
                    </p>
                  </div>
                  <span className="bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {role}
                  </span>
                </div>

                {workspace.description && (
                  <p className="text-muted-foreground mt-2 line-clamp-2 text-sm">
                    {workspace.description}
                  </p>
                )}

                <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" />
                    {workspace._count.documents} docs
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" />
                    {workspace._count.tasks} tasks
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {workspace._count.memberships} members
                  </span>
                </div>
              </div>

              <div className="border-border mt-4 flex items-center justify-between gap-2 border-t pt-3">
                <Link
                  href="/settings"
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-medium transition"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </Link>

                {isOwner && (
                  <div className="flex items-center gap-2">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          disabled={isDeleting}
                          className="border-border hover:bg-accent rounded-md border px-2.5 py-1 text-xs font-medium transition"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(workspace.id)}
                          disabled={isDeleting}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-50"
                        >
                          {isDeleting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Confirm Delete
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingId(workspace.id)}
                        disabled={isDeleting}
                        aria-label={`Delete workspace ${workspace.name}`}
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
