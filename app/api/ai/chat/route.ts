import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma/client";
import { aiChatRequestSchema } from "@/lib/validations/ai";
import { withWorkspaceContext } from "@/lib/prisma/tenant-dal";
import {
  finalizeCredits,
  refundCredits,
  reserveCredits,
} from "@/services/billing.service";
import {
  buildCopilotSystemPrompt,
  truncateHistoryByTokenBudget,
} from "@/lib/ai/prompts";
import {
  getEngineLabel,
  resolveAiProvider,
  streamAiCompletion,
} from "@/lib/ai/providers";
import type { AiCitation } from "@/lib/ai/types";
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
      `ai:chat:${user.id}`,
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
    const parsed = aiChatRequestSchema.safeParse(body);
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

    const { workspaceId, threadId, model, message, mentions, attachments } =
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

    const { citations, activeThread } = await withWorkspaceContext(
      { userId: user.id, workspaceId, permission: "ai:execute" },
      async (tx) => {
        const fetchedCitations: AiCitation[] = [];
        for (const mention of mentions) {
          if (mention.type === "doc") {
            const doc = await tx.document.findFirst({
              where: { id: mention.id, workspaceId, deletedAt: null },
            });
            if (doc) {
              const sliceEnd = Math.min(400, doc.content.length);
              fetchedCitations.push({
                type: "doc",
                id: doc.id,
                title: doc.title,
                excerpt: doc.content.slice(0, sliceEnd),
                snippetRange: `chars 0-${sliceEnd}`,
              });
            }
          } else if (mention.type === "task") {
            const task = await tx.task.findFirst({
              where: { id: mention.id, workspaceId },
            });
            if (task) {
              const desc = task.description ?? "";
              const excerpt = `${task.status} • ${task.priority} • ${desc.slice(0, 300)}`;
              fetchedCitations.push({
                type: "task",
                id: task.id,
                title: task.title,
                excerpt,
                snippetRange: `status:${task.status}`,
              });
            }
          }
        }

        const threadRow = threadId
          ? await tx.aiThread.findFirst({
              where: { id: threadId, workspaceId, userId: user.id },
              include: {
                messages: {
                  orderBy: { createdAt: "asc" },
                  take: 30,
                  select: { role: true, content: true },
                },
              },
            })
          : null;

        return { citations: fetchedCitations, activeThread: threadRow };
      },
    );

    const rawHistory = (activeThread?.messages ?? [])
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));
    const history = truncateHistoryByTokenBudget(rawHistory, 3000);

    const attachmentChars = attachments.reduce(
      (sum, a) => sum + a.content.length,
      0,
    );
    const cost = 1 + Math.min(2, Math.floor(attachmentChars / 25_000));
    const reservation = await reserveCredits({
      workspaceId,
      userId: user.id,
      action: "COPILOT_CHAT",
      model,
      credits: cost,
    });

    const provider = resolveAiProvider(model);
    const initialEngineLabel = getEngineLabel(provider.name, model);

    const thread =
      activeThread ??
      (await prisma.aiThread.create({
        data: {
          workspaceId,
          userId: user.id,
          title: message.slice(0, 60),
          model,
        },
      }));

    const systemPrompt = buildCopilotSystemPrompt(citations, attachments);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const sendEvent = (event: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };

        sendEvent({
          type: "meta",
          threadId: thread.id,
          provider: provider.name,
          engineLabel: initialEngineLabel,
          citations,
        });

        let fullText = "";
        let finalTokens = 0;
        let finalProvider = provider.name;
        let finalEngineLabel = initialEngineLabel;

        try {
          for await (const chunk of streamAiCompletion({
            model,
            systemPrompt,
            userPrompt: message,
            history,
            citations,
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

          await prisma.aiMessage.createMany({
            data: [
              {
                threadId: thread.id,
                role: "user",
                content: message,
                model: finalEngineLabel,
                tokenCount: Math.ceil(message.length / 4),
                citationsJson: JSON.stringify(citations),
              },
              {
                threadId: thread.id,
                role: "assistant",
                content: fullText,
                model: finalEngineLabel,
                tokenCount: finalTokens,
                citationsJson: JSON.stringify(citations),
              },
            ],
          });

          sendEvent({
            type: "done",
            tokens: finalTokens,
            provider: finalProvider,
            engineLabel: finalEngineLabel,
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
        "X-Thread-Id": thread.id,
        "X-Ai-Provider": provider.name,
        "X-Ai-Engine": initialEngineLabel,
      },
    });
  } catch (error) {
    logger.error("POST /api/ai/chat error", "api/ai/chat", {
      error: error instanceof Error ? error.message : String(error),
    });
    return toErrorResponse(error);
  }
}
