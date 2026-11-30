import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { AppError } from "@/lib/errors";
import { toggleDocumentShare } from "@/app/actions/documents";
import { shareDocumentSchema } from "@/lib/validations/document";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** POST /api/documents/[documentId]/share — toggle public sharing. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await params;
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, shareDocumentSchema);
    const result = await toggleDocumentShare(workspaceId, documentId, input);
    return ok({ ...result, documentId });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
