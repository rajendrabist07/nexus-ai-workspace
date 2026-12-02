import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma/client";
import { aiChatRequestSchema } from "@/lib/validations/ai";
import { requireWorkspacePermission } from "@/services/authz.service";
import {
  finalizeCredits,
  refundCredits,
  reserveCredits,
} from "@/services/billing.service";
import { buildCopilotSystemPrompt } from "@/lib/ai/prompts";
import { createTextStream, generateAiCompletion } from "@/lib/ai/providers";
import type { AiCitation } from "@/lib/ai/types";
import { checkRateLimit } from "@/lib/rate-limit";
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

    const userRate = checkRateLimit(
      `ai:chat:${user.id}`,
      apiConfig.rateLimit.aiRequestsPerMinute,
      60_000,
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

    const { workspaceId, threadId, model, message, mentions } = parsed.data;
    const wsRate = checkRateLimit(
      `ai:ws:${workspaceId}`,
      apiConfig.rateLimit.aiRequestsPerMinute * 2,
      60_000,
    );
    if (!wsRate.allowed) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AI.RATE_LIMITED },
        { status: 429 },
      );
    }

    await requireWorkspacePermission(user.id, workspaceId, "ai:execute");

    const citations: AiCitation[] = [];
    for (const mention of mentions) {
      if (mention.type === "doc") {
        const doc = await prisma.document.findFirst({
          where: { id: mention.id, workspaceId },
        });
        if (doc) {
          citations.push({
            type: "doc",
            id: doc.id,
            title: doc.title,
            excerpt: doc.content.slice(0, 400),
          });
        }
      } else if (mention.type === "task") {
        const task = await prisma.task.findFirst({
          where: { id: mention.id, workspaceId },
        });
        if (task) {
          citations.push({
            type: "task",
            id: task.id,
            title: task.title,
            excerpt: `${task.status} • ${task.priority} • ${task.description ?? ""}`,
          });
        }
      }
    }

    const activeThread = threadId
      ? await prisma.aiThread.findFirst({
          where: { id: threadId, workspaceId, userId: user.id },
          include: {
            messages: {
              orderBy: { createdAt: "asc" },
              take: 12,
              select: { role: true, content: true },
            },
          },
        })
      : null;

    const history = (activeThread?.messages ?? [])
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    const cost = 1;
    const reservation = await reserveCredits({
      workspaceId,
      userId: user.id,
      action: "COPILOT_CHAT",
      model,
      credits: cost,
    });

    let completion;
    try {
      const systemPrompt = buildCopilotSystemPrompt(citations);
      completion = await generateAiCompletion({
        model,
        systemPrompt,
        userPrompt: message,
        history,
        citations,
      });

      await finalizeCredits({
        usageLogId: reservation.id,
        model: completion.model,
        tokens: completion.tokens,
      });
    } catch (aiError) {
      await refundCredits({
        workspaceId,
        usageLogId: reservation.id,
        credits: cost,
      });
      throw aiError;
    }

    const thread =
      activeThread ??
      (await prisma.aiThread.create({
        data: {
          workspaceId,
          userId: user.id,
          title: message.slice(0, 60),
          model: completion.model,
        },
      }));

    await prisma.aiMessage.createMany({
      data: [
        {
          threadId: thread.id,
          role: "user",
          content: message,
          model: completion.model,
          tokenCount: Math.ceil(message.length / 4),
        },
        {
          threadId: thread.id,
          role: "assistant",
          content: completion.content,
          model: completion.model,
          tokenCount: completion.tokens,
          citationsJson: JSON.stringify(citations),
        },
      ],
    });

    const stream = createTextStream(completion.content);
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Thread-Id": thread.id,
        "X-Ai-Provider": completion.provider,
        "X-Ai-Tokens": String(completion.tokens),
      },
    });
  } catch (error) {
    logger.error("POST /api/ai/chat error", "api/ai/chat", {
      error: error instanceof Error ? error.message : String(error),
    });
    return toErrorResponse(error);
  }
}
