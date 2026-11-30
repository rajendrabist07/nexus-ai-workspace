import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { listUserWorkspaces } from "@/lib/workspace/access";
import { createWorkspace } from "@/app/actions/workspace";
import { createWorkspaceSchema } from "@/lib/validations/workspace";

/** GET /api/workspaces — list every workspace the user belongs to. */
export async function GET(request: Request) {
  try {
    const user = await requireUserFromRequest(request);
    const workspaces = await listUserWorkspaces(user.id);
    return ok({
      workspaces: workspaces.map((w) => ({
        id: w.workspace.id,
        name: w.workspace.name,
        slug: w.workspace.slug,
        description: w.workspace.description,
        avatarUrl: w.workspace.avatarUrl,
        role: w.role,
        status: w.status,
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/workspaces — create a new workspace. */
export async function POST(request: Request) {
  try {
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, createWorkspaceSchema);
    const workspace = await createWorkspace(input);
    return ok({ workspace }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
