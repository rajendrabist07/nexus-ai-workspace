import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { parseJsonBody } from "@/lib/http";
import {
  createWorkspaceForUser,
  getWorkspaceBySlug,
  getWorkspacesByUserId,
} from "@/services/workspace.service";
import { createWorkspaceSchema } from "@/lib/validations/workspace";
import { MESSAGES } from "@/constants/messages";
import { logger } from "@/lib/logger";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const workspaces = await getWorkspacesByUserId(user.id);
    return NextResponse.json({ success: true, data: workspaces });
  } catch (error) {
    logger.error("GET /api/workspaces error", "api/workspaces", {
      error: String(error),
    });
    return NextResponse.json(
      { success: false, message: MESSAGES.GENERIC.SERVER_ERROR },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const jsonBody = await parseJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const result = createWorkspaceSchema.safeParse(jsonBody.data);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          message: MESSAGES.GENERIC.VALIDATION_FAILED,
          errors: result.error.flatten(),
        },
        { status: 400 },
      );
    }

    const existing = await getWorkspaceBySlug(result.data.slug);
    if (existing) {
      return NextResponse.json(
        { success: false, message: MESSAGES.WORKSPACE.SLUG_TAKEN },
        { status: 409 },
      );
    }

    const workspace = await createWorkspaceForUser(user.id, result.data);
    return NextResponse.json(
      { success: true, data: workspace },
      { status: 201 },
    );
  } catch (error) {
    logger.error("POST /api/workspaces error", "api/workspaces", {
      error: String(error),
    });
    return NextResponse.json(
      { success: false, message: MESSAGES.GENERIC.SERVER_ERROR },
      { status: 500 },
    );
  }
}
