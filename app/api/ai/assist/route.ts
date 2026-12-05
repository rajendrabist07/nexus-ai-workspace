import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { aiAssistActionSchema } from "@/lib/validations/ai";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  finalizeCredits,
  refundCredits,
  reserveCredits,
} from "@/services/billing.service";
import { buildDocAssistPrompt } from "@/lib/ai/prompts";
import { generateAiCompletion } from "@/lib/ai/providers";
import { saveDocumentArtifact } from "@/services/document.service";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import { apiConfig } from "@/config/api";
import { MESSAGES } from "@/constants/messages";
import { logger } from "@/lib/logger";
import { toErrorResponse } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const userRate = await checkRateLimitWithPolicy(
      `ai:assist:${user.id}`,
      apiConfig.rateLimit.aiRequestsPerMinute,
      60_000,
      "open",
    );
    if (!userRate.allowed) {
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

    const { workspaceId, documentId, action, targetLanguage, text, model } =
      parsed.data;
    const wsRate = await checkRateLimitWithPolicy(
      `ai:ws:${workspaceId}`,
      apiConfig.rateLimit.aiRequestsPerMinute * 2,
      60_000,
      "open",
    );
    if (!wsRate.allowed) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AI.RATE_LIMITED },
        { status: 429 },
      );
    }

    await requireWorkspacePermission(user.id, workspaceId, "ai:execute");

    const cost = 1;
    const reservation = await reserveCredits({
      workspaceId,
      userId: user.id,
      action: `DOC_ASSIST:${action}`,
      model,
      credits: cost,
    });

    try {
      const { system, user: prompt } = buildDocAssistPrompt(
        action,
        text,
        targetLanguage,
      );
      const result = await generateAiCompletion({
        model,
        systemPrompt: system,
        userPrompt: prompt,
      });

      await finalizeCredits({
        workspaceId,
        usageLogId: reservation.id,
        model: result.model,
        tokens: result.tokens,
      });

      let artifact = null;
      if (
        documentId &&
        (action === "summarize" ||
          action === "translate" ||
          action === "translate_ne" ||
          action === "translate_es")
      ) {
        const lang =
          action === "summarize"
            ? null
            : (targetLanguage ??
              (action === "translate_ne" ? "Nepali" : "Spanish"));
        artifact = await saveDocumentArtifact(user.id, {
          workspaceId,
          documentId,
          kind: action === "summarize" ? "SUMMARY" : "TRANSLATION",
          targetLanguage: lang,
          content: result.content,
          model: result.engineLabel,
        });
      }

      return NextResponse.json({
        success: true,
        data: {
          content: result.content,
          tokens: result.tokens,
          provider: result.provider,
          engineLabel: result.engineLabel,
          artifact,
        },
      });
    } catch (aiError) {
      await refundCredits({
        workspaceId,
        usageLogId: reservation.id,
        credits: cost,
      });
      throw aiError;
    }
  } catch (error) {
    logger.error("POST /api/ai/assist error", "api/ai/assist", {
      error: error instanceof Error ? error.message : String(error),
    });
    return toErrorResponse(error);
  }
}
