import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth-session";
import { withWorkspaceContext } from "@/lib/prisma/tenant-dal";
import { MESSAGES } from "@/constants/messages";
import { toErrorResponse } from "@/lib/errors";

const renameThreadSchema = z.object({
  workspaceId: z.string().min(1),
  threadId: z.string().min(1),
  title: z.string().trim().min(1, "Title is required").max(120),
});

const deleteThreadSchema = z.object({
  workspaceId: z.string().min(1),
  threadId: z.string().min(1),
});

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

    if (threadId) {
      const thread = await withWorkspaceContext(
        { userId: user.id, workspaceId, minRole: "VIEWER" },
        (tx) =>
          tx.aiThread.findFirst({
            where: { id: threadId, workspaceId, userId: user.id },
            include: {
              messages: {
                orderBy: { createdAt: "asc" },
              },
            },
          }),
      );
      if (!thread) {
        return NextResponse.json(
          { success: false, message: "Thread not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(
        { success: true, data: thread },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const threads = await withWorkspaceContext(
      { userId: user.id, workspaceId, minRole: "VIEWER" },
      (tx) =>
        tx.aiThread.findMany({
          where: { workspaceId, userId: user.id },
          orderBy: { updatedAt: "desc" },
          take: 20,
          select: {
            id: true,
            title: true,
            model: true,
            updatedAt: true,
          },
        }),
    );

    return NextResponse.json(
      { success: true, data: threads },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = renameThreadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: MESSAGES.GENERIC.VALIDATION_FAILED,
          errors: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const res = await withWorkspaceContext(
      {
        userId: user.id,
        workspaceId: parsed.data.workspaceId,
        permission: "ai:execute",
      },
      (tx) =>
        tx.aiThread.updateMany({
          where: {
            id: parsed.data.threadId,
            workspaceId: parsed.data.workspaceId,
            userId: user.id,
          },
          data: { title: parsed.data.title },
        }),
    );

    if (res.count === 0) {
      return NextResponse.json(
        { success: false, message: "Thread not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = deleteThreadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: MESSAGES.GENERIC.VALIDATION_FAILED,
          errors: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const res = await withWorkspaceContext(
      {
        userId: user.id,
        workspaceId: parsed.data.workspaceId,
        permission: "ai:execute",
      },
      (tx) =>
        tx.aiThread.deleteMany({
          where: {
            id: parsed.data.threadId,
            workspaceId: parsed.data.workspaceId,
            userId: user.id,
          },
        }),
    );

    if (res.count === 0) {
      return NextResponse.json(
        { success: false, message: "Thread not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
