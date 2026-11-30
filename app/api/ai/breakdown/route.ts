import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { AppError } from "@/lib/errors";
import { createTaskBreakdown } from "@/app/actions/ai";
import { aiBreakdownSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** POST /api/ai/breakdown?workspaceId=... — break a goal into tasks. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, aiBreakdownSchema);
    const result = await createTaskBreakdown(workspaceId, input);
    return ok(result, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
