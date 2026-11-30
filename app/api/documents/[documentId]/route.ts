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
import { updateDocument, deleteDocument } from "@/app/actions/documents";
import { updateDocumentSchema } from "@/lib/validations/document";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/documents/[documentId]?workspaceId=... — fetch a document. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "document:read");

    const document = await prisma.document.findFirst({
      where: { id: documentId, workspaceId },
      include: {
        creator: { select: { id: true, name: true } },
        updater: { select: { id: true, name: true } },
      },
    });
    if (!document) throw AppError.notFound(MESSAGES.document.notFound);

    return ok({ document });
  } catch (error) {
    return fail(error);
  }
}

/** PATCH /api/documents/[documentId]?workspaceId=... — update metadata. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, updateDocumentSchema);
    const document = await updateDocument(workspaceId, documentId, input);
    return ok({ document });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/documents/[documentId]?workspaceId=... — delete a document. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    await deleteDocument(workspaceId, documentId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
