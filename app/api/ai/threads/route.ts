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
import { providerLabel } from "@/lib/ai";
import { createThreadSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/ai/threads?workspaceId=... — list the user's AI threads. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "ai:use");

    const threads = await prisma.aiThread.findMany({
      where: { workspaceId, createdBy: user.id, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      take: 50,
    });

    return ok({
      threads: threads.map((t) => ({
        id: t.id,
        workspaceId: t.workspaceId,
        title: t.title,
        type: t.type,
        model: t.model,
        updatedAt: t.updatedAt,
        createdAt: t.createdAt,
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/ai/threads?workspaceId=... — create an AI thread. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "ai:use");

    const input = await parseJsonBody(request, createThreadSchema);
    const thread = await prisma.aiThread.create({
      data: {
        workspaceId,
        title: input.title,
        type: input.type,
        model: input.model ?? providerLabel(),
        createdBy: user.id,
      },
    });

    return ok({ thread }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
