import { prisma } from "@/lib/prisma/client";
import { hasPermission, type Permission } from "@/constants/roles";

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

export async function requireWorkspacePermission(
  userId: string,
  workspaceId: string,
  permission: Permission,
) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership) {
    throw new Error("FORBIDDEN: Not a member of this workspace.");
  }
  if (!hasPermission(membership.role, permission)) {
    throw new Error("FORBIDDEN: Insufficient workspace permissions.");
  }
  return membership;
}
