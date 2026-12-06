import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { withWorkspaceContext } from "@/lib/prisma/tenant-dal";
import { MESSAGES } from "@/constants/messages";
import { toErrorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId")?.trim();
    if (!workspaceId) {
      return NextResponse.json(
        { success: false, message: "workspaceId is required" },
        { status: 400 },
      );
    }

    const logs = await withWorkspaceContext(
      { userId: user.id, workspaceId, permission: "content:read" },
      async (tx) =>
        tx.activityLog.findMany({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { user: { select: { name: true, email: true } } },
        }),
    );

    return NextResponse.json(
      { success: true, logs },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
