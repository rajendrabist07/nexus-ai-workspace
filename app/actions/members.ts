"use server";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import { MESSAGES } from "@/constants/messages";
import {
  createMemberSchema,
  updateMemberSchema,
  type CreateMemberInput,
  type UpdateMemberInput,
} from "@/lib/validations/workspace";

/**
 * Workspace member server actions: invite (existing user or pending invite),
 * change role, and remove. The OWNER role is protected against demotion and
 * removal.
 */

/** Invite a member by email. Requires `member:manage`. */
export async function inviteMember(
  workspaceId: string,
  input: CreateMemberInput,
): Promise<{ id: string; status: string; role: string }> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "member:manage");

  const parsed = createMemberSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid member input.", parsed.error.issues);
  }
  const { email, role } = parsed.data;

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    const already = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: existingUser.id } },
      select: { id: true },
    });
    if (already) throw AppError.conflict(MESSAGES.member.alreadyMember);

    const member = await prisma.workspaceMember.create({
      data: {
        workspaceId,
        userId: existingUser.id,
        role,
        status: "ACTIVE",
        joinedAt: new Date(),
      },
      select: { id: true, status: true, role: true },
    });

    await recordActivity({
      workspaceId,
      actorId: session.user.id,
      action: "member.joined",
      targetType: "member",
      targetId: member.id,
    });

    return member;
  }

  // No account yet — create a pending invite with a one-time token.
  const inviteToken = crypto.randomUUID().replace(/-/g, "");
  const member = await prisma.workspaceMember.create({
    data: {
      workspaceId,
      userId: `pending:${inviteToken}`,
      role,
      status: "PENDING",
      invitedBy: session.user.id,
      invitedEmail: email,
      inviteToken,
    },
    select: { id: true, status: true, role: true },
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "member.invited",
    targetType: "member",
    targetId: member.id,
    metadata: { email },
  });

  return member;
}

/** Change a member's role. Requires `member:manage`. */
export async function updateMemberRole(
  workspaceId: string,
  memberId: string,
  input: UpdateMemberInput,
): Promise<{ id: string; role: string }> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "member:manage");

  const parsed = updateMemberSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid role input.", parsed.error.issues);
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: { id: memberId },
    include: { workspace: { select: { ownerId: true } } },
  });
  if (!membership || membership.workspaceId !== workspaceId) {
    throw AppError.notFound(MESSAGES.member.removed);
  }

  // Protect the workspace owner from demotion.
  if (
    membership.userId === membership.workspace.ownerId &&
    parsed.data.role !== "OWNER"
  ) {
    throw AppError.forbidden("The workspace owner cannot be demoted.");
  }

  const updated = await prisma.workspaceMember.update({
    where: { id: memberId },
    data: { role: parsed.data.role },
    select: { id: true, role: true },
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "member.role_changed",
    targetType: "member",
    targetId: memberId,
    metadata: { role: parsed.data.role },
  });

  return updated;
}

/** Remove a member. Requires `member:manage`. */
export async function removeMember(
  workspaceId: string,
  memberId: string,
): Promise<void> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "member:manage");

  const membership = await prisma.workspaceMember.findUnique({
    where: { id: memberId },
    include: { workspace: { select: { ownerId: true } } },
  });
  if (!membership || membership.workspaceId !== workspaceId) {
    throw AppError.notFound(MESSAGES.member.removed);
  }

  if (membership.userId === membership.workspace.ownerId) {
    throw AppError.forbidden("The workspace owner cannot be removed.");
  }

  await prisma.workspaceMember.delete({ where: { id: memberId } });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "member.removed",
    targetType: "member",
    targetId: memberId,
  });
}
