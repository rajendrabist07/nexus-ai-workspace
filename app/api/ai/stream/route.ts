import {
  requireUserFromRequest,
  parseJsonBody,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { rateLimit, AI_RATE_LIMITS } from "@/lib/ratelimit";
import {
  streamCompletion,
  gatherContext,
  buildChatSystemPrompt,
  consumeCredits,
  getOrCreateSubscription,
  ensureMonthlyReset,
} from "@/lib/ai";
import { MESSAGES } from "@/constants/messages";
import { sendMessageSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
} as const;

/** POST /api/ai/stream?workspaceId=... — stream a chat completion over SSE. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    const userId = user.id;
    await requirePermission(workspaceId, userId, "ai:use");

    const limited = rateLimit(`${userId}:ai-chat`, AI_RATE_LIMITS.chat.limit, AI_RATE_LIMITS.chat.windowMs);
    if (!limited.allowed) {
      throw AppError.rateLimited(MESSAGES.ai.rateLimited);
    }

    const input = await parseJsonBody(request, sendMessageSchema);
    const { threadId, content, model, references } = input;

    const thread = await prisma.aiThread.findFirst({
      where: { id: threadId, workspaceId },
      include: {
        workspace: { select: { name: true } },
        _count: { select: { messages: true } },
      },
    });
    if (!thread) throw AppError.notFound("Thread not found.");

    // Reject early when the workspace is out of credits (before streaming).
    const subscription = await ensureMonthlyReset(
      await getOrCreateSubscription(workspaceId),
    );
    if (subscription.creditsBalance <= 0) {
      throw AppError.quotaExceeded();
    }

    const contextBlock = await gatherContext(workspaceId, references ?? []);
    const system = buildChatSystemPrompt({
      workspaceName: thread.workspace.name,
      contextBlock: contextBlock || undefined,
    });

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        const send = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        try {
          // Persist the user turn.
          const userMessage = await prisma.aiMessage.create({
            data: {
              threadId,
              role: "USER",
              content,
              authorId: userId,
              references,
            },
          });

          // Title the thread from the first message.
          if (thread._count.messages === 0) {
            await prisma.aiThread.update({
              where: { id: threadId },
              data: { title: content.slice(0, 48).trim() || "New chat" },
            });
          }

          send({ type: "start", messageId: userMessage.id });

          // Iterate the generator manually so we capture both the streamed
          // deltas and the final ProviderUsage (the generator's return value).
          const completion = streamCompletion({
            system,
            messages: [{ role: "user", content }],
            model: model ?? thread.model,
          });

          let usage = {
            model: model ?? thread.model,
            tokens: 0,
            provider: "mock" as "mock" | "openai-compatible",
          };
          let fullText = "";

          while (true) {
            const { done, value } = await completion.next();
            if (done) {
              usage = value;
              break;
            }
            fullText += value;
            send({ type: "delta", text: value });
          }

          await prisma.aiMessage.create({
            data: {
              threadId,
              role: "ASSISTANT",
              content: fullText,
              tokens: usage.tokens,
              model: usage.model,
              authorId: userId,
            },
          });

          let balance = subscription.creditsBalance;
          try {
            const result = await consumeCredits(
              workspaceId,
              userId,
              usage.tokens,
              "AI_CHAT",
              usage.model,
            );
            balance = result.balance;
          } catch (creditError) {
            // Credits exhausted mid-stream: surface a terminal error event.
            logger.warn("Credit consumption failed mid-stream", { error: String(creditError) });
            send({
              type: "error",
              code: "QUOTA_EXCEEDED",
              message: MESSAGES.ai.quotaExceeded,
            });
            controller.close();
            return;
          }

          send({
            type: "done",
            usage,
            balance,
            provider: usage.provider,
          });
          controller.close();
        } catch (error) {
          logger.error("AI stream failed", { error: String(error) });
          send({
            type: "error",
            code: "PROVIDER_ERROR",
            message:
              error instanceof Error ? error.message : "AI stream failed.",
          });
          controller.close();
        }
      },
    });

    return new Response(stream, { headers: SSE_HEADERS });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
