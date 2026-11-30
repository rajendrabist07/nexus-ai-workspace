import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { updateMemberRole, removeMember } from "@/app/actions/members";
import { updateMemberSchema } from "@/lib/validations/workspace";

/** PATCH /api/workspaces/[workspaceId]/members/[memberId] — change role. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; memberId: string }> },
) {
  try {
    const { workspaceId, memberId } = await params;
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, updateMemberSchema);
    const member = await updateMemberRole(workspaceId, memberId, input);
    return ok({ member });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/workspaces/[workspaceId]/members/[memberId] — remove member. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; memberId: string }> },
) {
  try {
    const { workspaceId, memberId } = await params;
    await requireUserFromRequest(request);
    await removeMember(workspaceId, memberId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
