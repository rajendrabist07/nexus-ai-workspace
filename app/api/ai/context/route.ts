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
    const workspaceId = searchParams.get("workspaceId");
    if (!workspaceId) {
      return NextResponse.json(
        { success: false, message: "workspaceId is required" },
        { status: 400 },
      );
    }

    const data = await withWorkspaceContext(
      { userId: user.id, workspaceId, minRole: "VIEWER" },
      async (tx) => {
        const [docs, tasks] = await Promise.all([
          tx.document.findMany({
            where: { workspaceId, deletedAt: null },
            orderBy: { updatedAt: "desc" },
            select: { id: true, title: true },
          }),
          tx.task.findMany({
            where: { workspaceId },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
            select: { id: true, title: true },
          }),
        ]);
        return { docs, tasks };
      },
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
