import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { MESSAGES } from "@/constants/messages";
import { updateProject, deleteProject } from "@/app/actions/projects";
import { updateProjectSchema } from "@/lib/validations/project";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/projects/[projectId]?workspaceId=... — fetch a project + tasks. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  try {
    const { projectId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "project:read");

    const project = await prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      include: {
        tasks: {
          orderBy: [{ order: "asc" }, { createdAt: "asc" }],
          include: { assignee: { select: { id: true, name: true, image: true } } },
        },
      },
    });
    if (!project) throw AppError.notFound(MESSAGES.project.notFound);

    return ok({ project });
  } catch (error) {
    return fail(error);
  }
}

/** PATCH /api/projects/[projectId]?workspaceId=... — update a project. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  try {
    const { projectId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, updateProjectSchema);
    const project = await updateProject(workspaceId, projectId, input);
    return ok({ project });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/projects/[projectId]?workspaceId=... — delete a project. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  try {
    const { projectId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    await deleteProject(workspaceId, projectId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
