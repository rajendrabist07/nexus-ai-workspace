import {
  requireUserFromRequest,
  ok,
  fail,
} from "@/lib/http";
import { prisma } from "@/lib/db";

/**
 * GET /api/auth/me — the authenticated user's profile and workspaces.
 * Used by client components (e.g. the workspace switcher) to hydrate state.
 */
export async function GET(request: Request) {
  try {
    const user = await requireUserFromRequest(request);

    const [userRecord, memberships] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          createdAt: true,
        },
      }),
      prisma.workspaceMember.findMany({
        where: { userId: user.id },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true,
              description: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return ok({
      user: userRecord,
      workspaces: memberships.map((m) => ({
        ...m.workspace,
        role: m.role,
        status: m.status,
      })),
    });
  } catch (error) {
    return fail(error);
  }
}
