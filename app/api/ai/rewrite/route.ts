import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { AppError } from "@/lib/errors";
import { rateLimit, AI_RATE_LIMITS } from "@/lib/ratelimit";
import { collectCompletion, consumeCredits, REWRITE_SYSTEM_PROMPT } from "@/lib/ai";
import { MESSAGES } from "@/constants/messages";
import { aiRewriteSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

/** POST /api/ai/rewrite?workspaceId=... — rewrite/polish selected text. */
export async function POST(request: Request) {
  try {
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "ai:use");

    const limited = rateLimit(
      `${user.id}:ai-rewrite`,
      AI_RATE_LIMITS.rewrite.limit,
      AI_RATE_LIMITS.rewrite.windowMs,
    );
    if (!limited.allowed) throw AppError.rateLimited(MESSAGES.ai.rateLimited);

    const input = await parseJsonBody(request, aiRewriteSchema);
    const { instruction, text, style } = input;

    const { text: result, usage } = await collectCompletion({
      system: REWRITE_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Style: ${style}\n\nOriginal text:\n${text}\n\nInstruction: ${instruction}`,
        },
      ],
    });

    const credits = await consumeCredits(
      workspaceId,
      user.id,
      usage.tokens,
      "AI_REWRITE",
      usage.model,
    );

    return ok({ text: result, usage, credits });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
