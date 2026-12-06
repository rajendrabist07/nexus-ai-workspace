import crypto from "crypto";
import { prisma } from "@/lib/prisma/client";
import { PLAN_TIERS } from "@/constants/plans";
import { logger } from "@/lib/logger";
import { requireWorkspaceRole } from "@/services/authz.service";
import {
  assertCanAddMember,
  assertCanCreateWorkspace,
} from "@/lib/entitlements";
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from "@/lib/validations/workspace";

export async function createWorkspaceForUser(
  userId: string,
  data: CreateWorkspaceInput,
) {
  await assertCanCreateWorkspace(userId);
  const periodStart = new Date();
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  return prisma.workspace.create({
    data: {
      name: data.name,
      slug: data.slug,
      description: data.description,
      memberships: {
        create: {
          userId,
          role: "OWNER",
        },
      },
      subscription: {
        create: {
          tier: "FREE",
          status: "ACTIVE",
          monthlyCredits: PLAN_TIERS.FREE.monthlyCredits,
          creditsUsed: 0,
          periodStart,
          periodEnd,
        },
      },
      creditLedger: {
        create: {
          userId,
          entryType: "GRANT",
          amount: PLAN_TIERS.FREE.monthlyCredits,
          balanceAfter: PLAN_TIERS.FREE.monthlyCredits,
          reason: "Workspace initial grant (Starter)",
        },
      },
      activityLogs: {
        create: {
          userId,
          action: "WORKSPACE_CREATED",
          entityType: "Workspace",
          metadata: JSON.stringify({ name: data.name, slug: data.slug }),
        },
      },
    },
  });
}

export async function getWorkspacesByUserId(userId: string) {
  try {
    return await prisma.workspace.findMany({
      where: {
        memberships: {
          some: { userId },
        },
      },
      include: {
        memberships: {
          where: { userId },
          select: { role: true },
        },
        subscription: {
          select: {
            tier: true,
            monthlyCredits: true,
            creditsUsed: true,
          },
        },
        _count: {
          select: {
            documents: true,
            tasks: true,
            memberships: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    logger.warn(
      "Database unavailable in getWorkspacesByUserId",
      "workspace.service",
      { error: String(error) },
    );
    return [];
  }
}

export async function getWorkspaceOverview(
  workspaceId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "VIEWER");
  }
  try {
    const [
      projectCount,
      taskCount,
      completedTaskCount,
      docCount,
      memberCount,
      workflowCount,
      subscription,
      recentActivity,
    ] = await Promise.all([
      prisma.project.count({ where: { workspaceId } }),
      prisma.task.count({ where: { workspaceId } }),
      prisma.task.count({ where: { workspaceId, status: "DONE" } }),
      prisma.document.count({ where: { workspaceId, deletedAt: null } }),
      prisma.membership.count({ where: { workspaceId } }),
      prisma.aiWorkflow.count({ where: { workspaceId } }),
      prisma.subscription.findUnique({ where: { workspaceId } }),
      prisma.activityLog.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { user: { select: { name: true, email: true } } },
      }),
    ]);

    return {
      projectCount,
      taskCount,
      completedTaskCount,
      docCount,
      memberCount,
      workflowCount,
      subscription,
      recentActivity,
    };
  } catch (error) {
    logger.warn("Failed to fetch workspace overview", "workspace.service", {
      error: String(error),
    });
    return {
      projectCount: 0,
      taskCount: 0,
      completedTaskCount: 0,
      docCount: 0,
      memberCount: 1,
      workflowCount: 0,
      subscription: null,
      recentActivity: [],
    };
  }
}

export async function getWorkspaceMembers(
  workspaceId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "VIEWER");
  }
  try {
    const [members, invites] = await Promise.all([
      prisma.membership.findMany({
        where: { workspaceId },
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true },
          },
        },
        orderBy: { joinedAt: "asc" },
      }),
      prisma.workspaceInvite.findMany({
        where: { workspaceId, acceptedAt: null },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return { members, invites };
  } catch (error) {
    logger.warn("Failed to fetch workspace members", "workspace.service", {
      error: String(error),
    });
    return { members: [], invites: [] };
  }
}

export async function inviteWorkspaceMember(
  workspaceId: string,
  invitedByUserId: string,
  email: string,
  role: "ADMIN" | "MEMBER" | "VIEWER",
) {
  await requireWorkspaceRole(invitedByUserId, workspaceId, "ADMIN");
  await assertCanAddMember(workspaceId);

  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const invite = await prisma.workspaceInvite.create({
    data: {
      workspaceId,
      email,
      role,
      token,
      expiresAt,
    },
  });

  await prisma.activityLog.create({
    data: {
      workspaceId,
      userId: invitedByUserId,
      action: "MEMBER_INVITED",
      entityType: "WorkspaceInvite",
      entityId: invite.id,
      metadata: JSON.stringify({ email, role }),
    },
  });

  return invite;
}

export async function getWorkspaceBySlug(slug: string) {
  try {
    return await prisma.workspace.findUnique({ where: { slug } });
  } catch {
    return null;
  }
}

export async function updateWorkspace(
  userId: string,
  workspaceId: string,
  data: UpdateWorkspaceInput,
) {
  await requireWorkspaceRole(userId, workspaceId, "ADMIN");
  return prisma.workspace.update({ where: { id: workspaceId }, data });
}

export async function deleteWorkspace(userId: string, workspaceId: string) {
  await requireWorkspaceRole(userId, workspaceId, "OWNER");
  return prisma.workspace.delete({ where: { id: workspaceId } });
}

export async function deleteActivityLog(
  userId: string,
  workspaceId: string,
  logId: string,
) {
  await requireWorkspaceRole(userId, workspaceId, "MEMBER");
  return prisma.activityLog.deleteMany({
    where: { id: logId, workspaceId },
  });
}

export async function clearWorkspaceActivityLogs(
  userId: string,
  workspaceId: string,
) {
  await requireWorkspaceRole(userId, workspaceId, "ADMIN");
  return prisma.activityLog.deleteMany({
    where: { workspaceId },
  });
}
