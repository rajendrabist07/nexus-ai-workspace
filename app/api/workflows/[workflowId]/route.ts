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
import { recordActivity } from "@/lib/workspace/activity";
import { createWorkflowSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/workflows/[workflowId]?workspaceId=... — fetch a workflow. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workflowId: string }> },
) {
  try {
    const { workflowId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workflow:read");

    const workflow = await prisma.aiWorkflow.findFirst({
      where: { id: workflowId, workspaceId },
    });
    if (!workflow) throw AppError.notFound(MESSAGES.workflow.notFound);

    return ok({ workflow });
  } catch (error) {
    return fail(error);
  }
}

/** PATCH /api/workflows/[workflowId]?workspaceId=... — update a workflow. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workflowId: string }> },
) {
  try {
    const { workflowId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workflow:write");

    const input = await parseJsonBody(request, createWorkflowSchema.partial());
    const workflow = await prisma.aiWorkflow.update({
      where: { id: workflowId },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.steps ? { steps: input.steps as object } : {}),
        ...(input.model ? { model: input.model } : {}),
        ...(input.isShared !== undefined ? { isShared: input.isShared } : {}),
      },
    });

    await recordActivity({
      workspaceId,
      actorId: user.id,
      action: "workflow.created",
      targetType: "workflow",
      targetId: workflowId,
    });

    return ok({ workflow });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/workflows/[workflowId]?workspaceId=... — delete a workflow. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workflowId: string }> },
) {
  try {
    const { workflowId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workflow:delete");

    await prisma.aiWorkflow.delete({ where: { id: workflowId } });
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
