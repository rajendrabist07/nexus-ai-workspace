import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { AppError } from "@/lib/errors";
import { updateDocumentContent } from "@/app/actions/documents";
import { updateDocumentContentSchema } from "@/lib/validations/document";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** PATCH /api/documents/[documentId]/content — update content + version. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, updateDocumentContentSchema);
    const document = await updateDocumentContent(workspaceId, documentId, input);
    return ok({ document });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
