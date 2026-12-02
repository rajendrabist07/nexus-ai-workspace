import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma/client";
import { requireWorkspaceRole } from "@/services/authz.service";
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
    const threadId = searchParams.get("threadId");

    if (!workspaceId) {
      return NextResponse.json(
        { success: false, message: "workspaceId is required" },
        { status: 400 },
      );
    }

    await requireWorkspaceRole(user.id, workspaceId, "VIEWER");

    if (threadId) {
      const thread = await prisma.aiThread.findFirst({
        where: { id: threadId, workspaceId, userId: user.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
      if (!thread) {
        return NextResponse.json(
          { success: false, message: "Thread not found" },
          { status: 404 },
        );
      }
      return NextResponse.json({ success: true, data: thread });
    }

    const threads = await prisma.aiThread.findMany({
      where: { workspaceId, userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        model: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ success: true, data: threads });
  } catch (error) {
    return toErrorResponse(error);
  }
}
