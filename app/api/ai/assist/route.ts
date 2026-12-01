import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { aiAssistActionSchema } from "@/lib/validations/ai";
import { requireWorkspacePermission } from "@/services/authz.service";
import { checkAndConsumeCredits } from "@/services/billing.service";
import { buildDocAssistPrompt } from "@/lib/ai/prompts";
import { generateAiCompletion } from "@/lib/ai/providers";
import { checkRateLimit } from "@/lib/rate-limit";
import { apiConfig } from "@/config/api";
import { MESSAGES } from "@/constants/messages";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const rate = checkRateLimit(
      `ai:assist:${user.id}`,
      apiConfig.rateLimit.aiRequestsPerMinute,
      60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AI.RATE_LIMITED },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = aiAssistActionSchema.safeParse(body);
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

    const { workspaceId, action, text, model } = parsed.data;
    await requireWorkspacePermission(user.id, workspaceId, "ai:execute");

    const { system, user: prompt } = buildDocAssistPrompt(action, text);
    const result = await generateAiCompletion({
      model,
      systemPrompt: system,
      userPrompt: prompt,
    });

    await checkAndConsumeCredits({
      workspaceId,
      userId: user.id,
      action: `DOC_ASSIST:${action}`,
      model: result.model,
      tokens: result.tokens,
      credits: 1,
    });

    return NextResponse.json({
      success: true,
      data: {
        content: result.content,
        tokens: result.tokens,
        provider: result.provider,
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg === "QUOTA_EXCEEDED") {
      return NextResponse.json(
        { success: false, message: MESSAGES.AI.QUOTA_EXCEEDED },
        { status: 402 },
      );
    }
    if (msg.startsWith("FORBIDDEN")) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.FORBIDDEN },
        { status: 403 },
      );
    }
    logger.error("POST /api/ai/assist error", "api/ai/assist", { error: msg });
    return NextResponse.json(
      { success: false, message: MESSAGES.GENERIC.SERVER_ERROR },
      { status: 500 },
    );
  }
}
