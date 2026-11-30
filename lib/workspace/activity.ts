import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

/**
 * Workspace activity log.
 *
 * Records high-signal events (membership changes, content mutations, AI usage)
 * so the team page and audit trail can surface a timeline. Failures here must
 * never break the primary operation, so errors are swallowed after logging.
 */

export type ActivityAction =
  | "workspace.created"
  | "workspace.updated"
  | "member.invited"
  | "member.joined"
  | "member.role_changed"
  | "member.removed"
  | "document.created"
  | "document.updated"
  | "document.deleted"
  | "document.shared"
  | "task.created"
  | "task.updated"
  | "task.moved"
  | "task.deleted"
  | "project.created"
  | "project.updated"
  | "workflow.created"
  | "workflow.run"
  | "ai.message"
  | "subscription.updated";

export interface ActivityInput {
  workspaceId: string;
  actorId?: string;
  action: ActivityAction;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}

export async function recordActivity(input: ActivityInput): Promise<void> {
  try {
    await prisma.workspaceActivity.create({
      data: {
        workspaceId: input.workspaceId,
        actorId: input.actorId ?? null,
        action: input.action,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        metadata: input.metadata
          ? (input.metadata as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch {
    // Activity logging is best-effort; never surface it to the caller.
  }
}

/** Fetch the most recent activity entries for a workspace. */
export async function getRecentActivity(workspaceId: string, limit = 20) {
  return prisma.workspaceActivity.findMany({
    where: { workspaceId },
    include: { actor: { select: { id: true, name: true, image: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
