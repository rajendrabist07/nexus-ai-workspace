import type { Workspace, WorkspaceMember } from "@prisma/client";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission, type WorkspaceRole } from "@/constants/roles";
import { MESSAGES } from "@/constants/messages";

/**
 * Workspace access control.
 *
 * Every workspace-scoped read/mutation must resolve the caller's membership
 * server-side and verify the required permission. This is the single choke
 * point that prevents IDOR: a client-supplied `workspaceId` is never trusted
 * without re-checking membership against the authenticated user.
 */

export interface WorkspaceContext {
  workspace: Workspace;
  membership: WorkspaceMember;
  role: WorkspaceRole;
}

/** Fetch a user's membership in a workspace (with the workspace), or null. */
export async function getMembership(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceContext | null> {
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
    include: { workspace: true },
  });

  if (!membership) return null;

  return {
    workspace: membership.workspace,
    membership,
    role: membership.role,
  };
}

/** Require that the user is a member of the workspace. Throws 403 otherwise. */
export async function requireMembership(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceContext> {
  const context = await getMembership(workspaceId, userId);
  if (!context) {
    throw AppError.forbidden(MESSAGES.workspace.notMember);
  }
  return context;
}

/** Require that the user's role satisfies a permission. Throws 403 otherwise. */
export async function requirePermission(
  workspaceId: string,
  userId: string,
  permission: Permission,
): Promise<WorkspaceContext> {
  const context = await requireMembership(workspaceId, userId);
  if (!can(context.role, permission)) {
    throw AppError.forbidden(MESSAGES.workspace.forbidden);
  }
  return context;
}

/** List every workspace the user belongs to (active memberships first). */
export async function listUserWorkspaces(userId: string) {
  return prisma.workspaceMember.findMany({
    where: { userId, status: "ACTIVE" },
    include: {
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: [{ workspace: { createdAt: "asc" } }],
  });
}

/** Resolve the user's "current" workspace — the one they own, else first. */
export async function getActiveWorkspace(userId: string): Promise<Workspace | null> {
  const owned = await prisma.workspace.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: "asc" },
  });
  if (owned) return owned;

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId, status: "ACTIVE" },
    orderBy: { workspace: { createdAt: "asc" } },
    include: { workspace: true },
  });
  return membership?.workspace ?? null;
}

/** Resolve a workspace by id and ensure the user is an ACTIVE member. */
export async function resolveWorkspace(workspaceId: string, userId: string) {
  const context = await requireMembership(workspaceId, userId);
  if (context.membership.status !== "ACTIVE") {
    throw AppError.forbidden(MESSAGES.workspace.notMember);
  }
  return context;
}
