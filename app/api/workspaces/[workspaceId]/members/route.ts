import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { ROLE_LABELS } from "@/constants/roles";
import { inviteMember } from "@/app/actions/members";
import { createMemberSchema, listMembersQuerySchema } from "@/lib/validations/workspace";

/** GET /api/workspaces/[workspaceId]/members — list workspace members. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workspace:read");

    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const parsed = listMembersQuerySchema.safeParse({ status });

    const members = await prisma.workspaceMember.findMany({
      where: {
        workspaceId,
        ...(parsed.success && parsed.data.status
          ? { status: parsed.data.status as "PENDING" | "ACTIVE" | "SUSPENDED" }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return ok({
      members: members.map((m) => ({
        id: m.id,
        userId: m.userId,
        name: m.user.name,
        email: m.user.email,
        image: m.user.image,
        role: m.role,
        roleLabel: ROLE_LABELS[m.role],
        status: m.status,
        joinedAt: m.joinedAt,
        invitedEmail: m.invitedEmail,
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

/** POST /api/workspaces/[workspaceId]/members — invite a member by email. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    await requireUserFromRequest(request);
    const input = await parseJsonBody(request, createMemberSchema);
    const member = await inviteMember(workspaceId, input);
    return ok({ member }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT() {
  return methodNotAllowed();
}
