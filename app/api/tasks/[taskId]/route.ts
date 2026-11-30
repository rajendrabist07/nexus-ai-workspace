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
import { updateTask, deleteTask } from "@/app/actions/tasks";
import { updateTaskSchema } from "@/lib/validations/task";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/tasks/[taskId]?workspaceId=... — fetch a single task. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const { taskId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "task:read");

    const task = await prisma.task.findFirst({
      where: { id: taskId, workspaceId },
      include: {
        project: { select: { id: true, name: true, color: true } },
        assignee: { select: { id: true, name: true, image: true } },
      },
    });
    if (!task) throw AppError.notFound(MESSAGES.task.notFound);

    return ok({ task });
  } catch (error) {
    return fail(error);
  }
}

/** PATCH /api/tasks/[taskId]?workspaceId=... — update a task. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const { taskId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, updateTaskSchema);
    const task = await updateTask(workspaceId, taskId, input);
    return ok({ task });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/tasks/[taskId]?workspaceId=... — delete a task. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const { taskId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    await deleteTask(workspaceId, taskId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
