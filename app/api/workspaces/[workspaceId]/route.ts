import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { getMembership } from "@/lib/workspace/access";
import { permissionsForRole } from "@/constants/roles";
import { AppError } from "@/lib/errors";
import { MESSAGES } from "@/constants/messages";
import { updateWorkspace, deleteWorkspace } from "@/app/actions/workspace";
import { updateWorkspaceSchema } from "@/lib/validations/workspace";

/** GET /api/workspaces/[workspaceId] — workspace detail + caller's role. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    const user = await requireUserFromRequest(request);

    const context = await getMembership(workspaceId, user.id);
    if (!context) throw AppError.forbidden(MESSAGES.workspace.notMember);

    return ok({
      workspace: {
        id: context.workspace.id,
        name: context.workspace.name,
        slug: context.workspace.slug,
        description: context.workspace.description,
        avatarUrl: context.workspace.avatarUrl,
        ownerId: context.workspace.ownerId,
        createdAt: context.workspace.createdAt,
      },
      role: context.role,
      permissions: permissionsForRole(context.role),
    });
  } catch (error) {
    return fail(error);
  }
}

/** PATCH /api/workspaces/[workspaceId] — update workspace metadata. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, updateWorkspaceSchema);
    const workspace = await updateWorkspace(workspaceId, input);
    return ok({ workspace });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/workspaces/[workspaceId] — delete the workspace. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    await requireUserFromRequest(request);
    await deleteWorkspace(workspaceId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
