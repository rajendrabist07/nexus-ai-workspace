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
import { recordActivity } from "@/lib/workspace/activity";
import { providerLabel } from "@/lib/ai";
import { createWorkflowSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

const WORKFLOW_SELECT = {
  id: true,
  workspaceId: true,
  name: true,
  description: true,
  steps: true,
  model: true,
  isShared: true,
  lastRunAt: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** GET /api/workflows?workspaceId=... — list workspace workflows. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workflow:read");

    const workflows = await prisma.aiWorkflow.findMany({
      where: { workspaceId },
      select: WORKFLOW_SELECT,
      orderBy: { updatedAt: "desc" },
    });

    return ok({ workflows });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/workflows?workspaceId=... — create a workflow. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workflow:write");

    const input = await parseJsonBody(request, createWorkflowSchema);
    const workflow = await prisma.aiWorkflow.create({
      data: {
        workspaceId,
        name: input.name,
        description: input.description ?? null,
        steps: input.steps as object,
        model: input.model ?? providerLabel(),
        isShared: input.isShared,
        createdBy: user.id,
      },
      select: WORKFLOW_SELECT,
    });

    await recordActivity({
      workspaceId,
      actorId: user.id,
      action: "workflow.created",
      targetType: "workflow",
      targetId: workflow.id,
    });

    return ok({ workflow }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
