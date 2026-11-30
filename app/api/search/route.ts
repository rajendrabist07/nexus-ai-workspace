import {
  requireUserFromRequest,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { AppError } from "@/lib/errors";
import { searchWorkspace } from "@/lib/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** GET /api/search?workspaceId=...&q=... — keyword search across the workspace. */
export async function GET(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workspace:read");

    const url = new URL(request.url);
    const query = url.searchParams.get("q") ?? "";
    const limit = Number.parseInt(url.searchParams.get("limit") ?? "8", 10);

    const results = await searchWorkspace(
      workspaceId,
      query,
      Number.isFinite(limit) && limit > 0 ? limit : 8,
    );

    return ok({ query, results });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}
