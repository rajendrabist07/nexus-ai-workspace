import { cookies } from "next/headers";

import type { Workspace, WorkspaceMember, WorkspaceRole } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { getMembership, getActiveWorkspace } from "@/lib/workspace/access";
import { AppError } from "@/lib/errors";

/** Cookie that stores the user's currently-selected workspace id. */
export const WORKSPACE_COOKIE = "nexus-workspace";

export interface ResolvedWorkspaceContext {
  workspace: Workspace;
  membership: WorkspaceMember;
  role: WorkspaceRole;
}

/**
 * Resolve the workspace context for the current request.
 *
 * Reads the selected-workspace cookie, validates the caller's membership, and
 * falls back to the user's active (owned) workspace when no valid cookie is
 * present. Returns null when there is no session or no workspace.
 */
export async function getWorkspaceContext(): Promise<ResolvedWorkspaceContext | null> {
  const session = await getSession();
  if (!session?.user) return null;

  const cookieStore = await cookies();
  const selectedId = cookieStore.get(WORKSPACE_COOKIE)?.value;

  if (selectedId) {
    const context = await getMembership(selectedId, session.user.id);
    if (context && context.membership.status === "ACTIVE") return context;
  }

  const fallback = await getActiveWorkspace(session.user.id);
  if (!fallback) return null;

  const context = await getMembership(fallback.id, session.user.id);
  if (!context) return null;

  return context;
}

/** Resolve the workspace context, throwing 401 when unauthenticated. */
export async function requireWorkspaceContext(): Promise<ResolvedWorkspaceContext> {
  const context = await getWorkspaceContext();
  if (!context) throw AppError.unauthenticated();
  return context;
}
