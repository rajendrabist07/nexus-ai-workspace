import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { parseJsonBody } from "@/lib/http";
import { aiAssistActionSchema } from "@/lib/validations/ai";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  finalizeCredits,
  refundCredits,
  reserveCredits,
} from "@/services/billing.service";
import { saveDocumentArtifact } from "@/services/document.service";
import { buildDocAssistPrompt } from "@/lib/ai/prompts";
import {
  getEngineLabel,
  resolveAiProvider,
  streamAiCompletion,
} from "@/lib/ai/providers";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import { apiConfig } from "@/config/api";
import { MESSAGES } from "@/constants/messages";
import { getRequestId, logger } from "@/lib/logger";
import { toErrorResponse } from "@/lib/errors";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  const startedAt = Date.now();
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
      const retryAfter = Math.max(
        1,
        Math.ceil((userRate.resetAt - Date.now()) / 1000),
      );
      return NextResponse.json(
        {
          success: false,
          message: `${MESSAGES.AI.RATE_LIMITED} Retry in ${retryAfter}s.`,
        },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const jsonBody = await parseJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const parsed = aiAssistActionSchema.safeParse(jsonBody.data);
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
      const retryAfter = Math.max(
        1,
        Math.ceil((wsRate.resetAt - Date.now()) / 1000),
      );
      return NextResponse.json(
        {
          success: false,
          message: `${MESSAGES.AI.RATE_LIMITED} Retry in ${retryAfter}s.`,
        },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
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

    const provider = resolveAiProvider(model);
    const initialEngineLabel = getEngineLabel(provider.name, model);
    const { system, user: prompt } = buildDocAssistPrompt(
      action,
      text,
      targetLanguage,
    );
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const sendEvent = (event: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };

        sendEvent({
          type: "meta",
          provider: provider.name,
          engineLabel: initialEngineLabel,
        });

        let fullText = "";
        let finalTokens = 0;
        let finalProvider = provider.name;
        let finalEngineLabel = initialEngineLabel;

        try {
          for await (const chunk of streamAiCompletion({
            model,
            systemPrompt: system,
            userPrompt: prompt,
            signal: request.signal,
            timeoutMs: 30_000,
          })) {
            if (chunk.provider) finalProvider = chunk.provider;
            if (chunk.engineLabel) finalEngineLabel = chunk.engineLabel;

            if (chunk.type === "token" && chunk.text) {
              fullText += chunk.text;
              sendEvent({ type: "token", text: chunk.text });
            } else if (chunk.type === "error") {
              sendEvent({
                type: "error",
                message: chunk.message ?? "Stream interrupted",
              });
              if (!fullText) {
                await refundCredits({
                  workspaceId,
                  usageLogId: reservation.id,
                  credits: cost,
                });
              } else {
                await finalizeCredits({
                  workspaceId,
                  usageLogId: reservation.id,
                  model: finalEngineLabel,
                  tokens: Math.ceil(fullText.length / 4),
                });
              }
              controller.close();
              return;
            } else if (chunk.type === "done") {
              finalTokens = chunk.tokens ?? Math.ceil(fullText.length / 4);
            }
          }

          await finalizeCredits({
            workspaceId,
            usageLogId: reservation.id,
            model: finalEngineLabel,
            tokens: finalTokens,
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
              content: fullText,
              model: finalEngineLabel,
            });
          }

          logger.info("AI doc assist completed", "api/ai/assist", {
            requestId,
            workspaceId,
            route: "/api/ai/assist",
            latencyMs: Date.now() - startedAt,
            credits: cost,
            provider: finalProvider,
          });

          sendEvent({
            type: "done",
            tokens: finalTokens,
            provider: finalProvider,
            engineLabel: finalEngineLabel,
            artifact,
          });
          controller.close();
        } catch (err) {
          if (!fullText) {
            await refundCredits({
              workspaceId,
              usageLogId: reservation.id,
              credits: cost,
            });
          } else {
            await finalizeCredits({
              workspaceId,
              usageLogId: reservation.id,
              model: finalEngineLabel,
              tokens: Math.ceil(fullText.length / 4),
            });
          }
          sendEvent({
            type: "error",
            message: err instanceof Error ? err.message : "Streaming error",
          });
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    logger.error("POST /api/ai/assist error", "api/ai/assist", {
      requestId,
      error: error instanceof Error ? error.message : String(error),
    });
    return toErrorResponse(error);
  }
}
