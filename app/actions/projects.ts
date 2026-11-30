"use server";

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/workspace/access";
import { recordActivity } from "@/lib/workspace/activity";
import { MESSAGES } from "@/constants/messages";
import {
  createProjectSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type UpdateProjectInput,
} from "@/lib/validations/project";

/** Project server actions: create/update/delete scoped to a workspace. */

const PROJECT_SELECT = {
  id: true,
  workspaceId: true,
  name: true,
  description: true,
  color: true,
  status: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
} as const;

type ProjectResult = {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  color: string;
  status: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

/** Create a project. Requires `project:write`. */
export async function createProject(
  workspaceId: string,
  input: CreateProjectInput,
): Promise<ProjectResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "project:write");

  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid project input.", parsed.error.issues);
  }
  const { name, description, color, status } = parsed.data;

  const project = await prisma.project.create({
    data: {
      workspaceId,
      name,
      description: description ?? null,
      color,
      status,
      createdBy: session.user.id,
    },
    select: PROJECT_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "project.created",
    targetType: "project",
    targetId: project.id,
  });

  return project as ProjectResult;
}

/** Update a project. Requires `project:write`. */
export async function updateProject(
  workspaceId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectResult> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "project:write");

  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid project input.", parsed.error.issues);
  }
  const { name, description, color, status } = parsed.data;

  const project = await prisma.project.update({
    where: { id: projectId },
    data: {
      ...(name ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(color ? { color } : {}),
      ...(status ? { status } : {}),
    },
    select: PROJECT_SELECT,
  });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "project.updated",
    targetType: "project",
    targetId: projectId,
  });

  return project as ProjectResult;
}

/** Delete a project (tasks cascade). Requires `project:delete`. */
export async function deleteProject(
  workspaceId: string,
  projectId: string,
): Promise<void> {
  const session = await requireSession();
  await requirePermission(workspaceId, session.user.id, "project:delete");

  await prisma.project.delete({ where: { id: projectId } });

  await recordActivity({
    workspaceId,
    actorId: session.user.id,
    action: "project.updated",
    targetType: "project",
    targetId: projectId,
  });
}
