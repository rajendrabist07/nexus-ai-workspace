"use server";

import { cookies } from "next/headers";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requireMembership } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import { getOrCreateSubscription } from "@/lib/ai/usage";
import { uniqueSlug } from "@/lib/utils";
import { WORKSPACE_COOKIE } from "@/lib/workspace/context";
import { MESSAGES } from "@/constants/messages";
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
} from "@/lib/validations/workspace";

/**
 * Workspace server actions.
 *
 * These are the single source of truth for workspace mutations: they validate,
 * enforce authorization, persist, and log activity. Route handlers and client
 * forms both call into them so there is exactly one implementation of each
 * business rule.
 */

async function assertSlugAvailable(slug: string, exceptId?: string) {
  const existing = await prisma.workspace.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (existing && existing.id !== exceptId) {
    throw AppError.conflict(MESSAGES.workspace.slugTaken);
  }
}

/** Switch the active workspace by setting the selection cookie. */
export async function switchWorkspace(workspaceId: string): Promise<void> {
  const session = await requireSession();
  await requireMembership(workspaceId, session.user.id);

  const store = await cookies();
  store.set(WORKSPACE_COOKIE, workspaceId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

/** Create a workspace with the caller as OWNER and a FREE subscription. */
export async function createWorkspace(
  input: CreateWorkspaceInput,
): Promise<{ id: string; slug: string; name: string }> {
  const session = await requireSession();
  const userId = session.user.id;

  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid workspace input.", parsed.error.issues);
  }
  const { name, description, slug } = parsed.data;

  const finalSlug = slug?.trim() || uniqueSlug(name);
  await assertSlugAvailable(finalSlug);

  const workspace = await prisma.workspace.create({
    data: {
      name,
      slug: finalSlug,
      description: description ?? null,
      ownerId: userId,
      members: {
        create: {
          userId,
          role: "OWNER",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      },
    },
    include: { members: true },
  });

  await getOrCreateSubscription(workspace.id);
  await recordActivity({
    workspaceId: workspace.id,
    actorId: userId,
    action: "workspace.created",
    targetType: "workspace",
    targetId: workspace.id,
  });

  return { id: workspace.id, slug: workspace.slug, name: workspace.name };
}

/** Update workspace metadata. Requires `workspace:manage`. */
export async function updateWorkspace(
  workspaceId: string,
  input: UpdateWorkspaceInput,
): Promise<{ id: string; name: string; slug: string }> {
  const session = await requireSession();
  const { requirePermission } = await import("@/lib/workspace/access");
  await requirePermission(workspaceId, session.user.id, "workspace:manage");

  const parsed = updateWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid workspace input.", parsed.error.issues);
  }
  const { name, description, slug } = parsed.data;

  if (slug && slug.trim()) {
    await assertSlugAvailable(slug.trim(), workspaceId);
  }

  const workspace = await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      ...(name ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(slug && slug.trim() ? { slug: slug.trim() } : {}),
    },
    select: { id: true, name: true, slug: true },
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "workspace.updated",
    targetType: "workspace",
    targetId: workspaceId,
  });

  return workspace;
}

/** Delete a workspace. Requires `settings:manage` (OWNER). */
export async function deleteWorkspace(workspaceId: string): Promise<void> {
  const session = await requireSession();
  const { requirePermission } = await import("@/lib/workspace/access");
  await requirePermission(workspaceId, session.user.id, "settings:manage");

  await prisma.workspace.delete({ where: { id: workspaceId } });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "workspace.updated",
    targetType: "workspace",
    targetId: workspaceId,
  });
}

/** Ensure the signed-in user owns at least one workspace (used after sign-up). */
export async function ensureInitialWorkspace(): Promise<{
  id: string;
  slug: string;
  name: string;
}> {
  const session = await requireSession();
  const userId = session.user.id;

  const existing = await prisma.workspace.findFirst({
    where: { ownerId: userId },
    select: { id: true, slug: true, name: true },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;

  const workspace = await prisma.workspace.create({
    data: {
      name: `${session.user.name ?? "My"} Workspace`,
      slug: uniqueSlug("my-workspace"),
      ownerId: userId,
      members: {
        create: {
          userId,
          role: "OWNER",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      },
    },
    select: { id: true, slug: true, name: true },
  });

  await getOrCreateSubscription(workspace.id);
  await recordActivity({
    workspaceId: workspace.id,
    actorId: userId,
    action: "workspace.created",
    targetType: "workspace",
    targetId: workspace.id,
  });

  return workspace;
}
