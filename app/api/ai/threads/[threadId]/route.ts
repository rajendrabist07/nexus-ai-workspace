import {
  requireUserFromRequest,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { MESSAGES } from "@/constants/messages";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/ai/threads/[threadId]?workspaceId=... — thread + message history. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  try {
    const { threadId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "ai:use");

    const thread = await prisma.aiThread.findFirst({
      where: { id: threadId, workspaceId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!thread) throw AppError.notFound(MESSAGES.error.notFound);

    return ok({
      thread: {
        id: thread.id,
        workspaceId: thread.workspaceId,
        title: thread.title,
        type: thread.type,
        model: thread.model,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
      },
      messages: thread.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        tokens: m.tokens,
        model: m.model,
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/ai/threads/[threadId]?workspaceId=... — delete a thread. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  try {
    const { threadId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "ai:use");

    const thread = await prisma.aiThread.findFirst({
      where: { id: threadId, workspaceId },
      select: { createdBy: true },
    });
    if (!thread) throw AppError.notFound(MESSAGES.error.notFound);
    if (thread.createdBy !== user.id) {
      throw AppError.forbidden("You can only delete your own threads.");
    }

    await prisma.aiThread.delete({ where: { id: threadId } });
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
