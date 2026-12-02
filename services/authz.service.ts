import { prisma } from "@/lib/prisma/client";
import {
  hasMinRole,
  hasPermission,
  type Permission,
  type WorkspaceRole,
} from "@/constants/roles";
import { AppError } from "@/lib/errors";
import { MESSAGES } from "@/constants/messages";

export async function getWorkspaceMembership(
  userId: string,
  workspaceId: string,
) {
  return prisma.membership.findUnique({
    where: {
      userId_workspaceId: {
        userId,
        workspaceId,
      },
    },
  });
}

export async function requireWorkspaceRole(
  userId: string,
  workspaceId: string,
  minRole: WorkspaceRole,
) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership) {
    throw new AppError("FORBIDDEN", 403, MESSAGES.AUTH.FORBIDDEN);
  }
  if (!hasMinRole(membership.role, minRole)) {
    throw new AppError("FORBIDDEN", 403, MESSAGES.AUTH.FORBIDDEN);
  }
  return membership;
}

export async function requireWorkspacePermission(
  userId: string,
  workspaceId: string,
  permission: Permission,
) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership) {
    throw new AppError("FORBIDDEN", 403, MESSAGES.AUTH.FORBIDDEN);
  }
  if (!hasPermission(membership.role, permission)) {
    throw new AppError("FORBIDDEN", 403, MESSAGES.AUTH.FORBIDDEN);
  }
  return membership;
}
