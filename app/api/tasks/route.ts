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
import { createTask } from "@/app/actions/tasks";
import {
  createTaskSchema,
  listTasksQuerySchema,
} from "@/lib/validations/task";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

const TASK_LIST_SELECT = {
  id: true,
  workspaceId: true,
  projectId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  assigneeId: true,
  tags: true,
  aiGenerated: true,
  estimate: true,
  order: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
  assignee: { select: { id: true, name: true, image: true } },
} as const;

/** GET /api/tasks?workspaceId=... — list tasks with optional filters. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "task:read");

    const url = new URL(request.url);
    const parsed = listTasksQuerySchema.safeParse({
      projectId: url.searchParams.get("projectId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      assigneeId: url.searchParams.get("assigneeId") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const where: Record<string, unknown> = { workspaceId };
    if (parsed.success) {
      if (parsed.data.projectId) where.projectId = parsed.data.projectId;
      if (parsed.data.status) where.status = parsed.data.status;
      if (parsed.data.assigneeId) where.assigneeId = parsed.data.assigneeId;
    }

    const tasks = await prisma.task.findMany({
      where,
      select: TASK_LIST_SELECT,
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      take: parsed.success ? parsed.data.limit : 100,
    });

    return ok({ tasks });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/tasks?workspaceId=... — create a task. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, createTaskSchema);
    const task = await createTask(workspaceId, input);
    return ok({ task }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
