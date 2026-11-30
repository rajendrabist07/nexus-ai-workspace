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
import { createProject } from "@/app/actions/projects";
import {
  createProjectSchema,
  listProjectsQuerySchema,
} from "@/lib/validations/project";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/projects?workspaceId=... — list projects. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "project:read");

    const url = new URL(request.url);
    const parsed = listProjectsQuerySchema.safeParse({
      status: url.searchParams.get("status") ?? undefined,
    });

    const projects = await prisma.project.findMany({
      where: {
        workspaceId,
        ...(parsed.success && parsed.data.status
          ? { status: parsed.data.status as never }
          : {}),
      },
      include: { _count: { select: { tasks: true } } },
      orderBy: { createdAt: "desc" },
    });

    return ok({
      projects: projects.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        name: p.name,
        description: p.description,
        color: p.color,
        status: p.status,
        taskCount: p._count.tasks,
        createdBy: p.createdBy,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/projects?workspaceId=... — create a project. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, createProjectSchema);
    const project = await createProject(workspaceId, input);
    return ok({ project }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
