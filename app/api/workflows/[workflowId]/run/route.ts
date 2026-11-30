import {
  requireUserFromRequest,
  parseJsonBody,
  ok,
  fail,
  methodNotAllowed,
} from "@/lib/http";
import { requirePermission } from "@/lib/workspace/access";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { rateLimit, AI_RATE_LIMITS } from "@/lib/ratelimit";
import {
  collectCompletion,
  consumeCredits,
  WORKFLOW_SYSTEM_PROMPT,
} from "@/lib/ai";
import { MESSAGES } from "@/constants/messages";
import { recordActivity } from "@/lib/workspace/activity";
import { runWorkflowSchema } from "@/lib/validations/ai";

function getWorkspaceId(request: Request): string {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) throw AppError.validation("workspaceId is required.");
  return workspaceId;
}

interface WorkflowStep {
  name: string;
  prompt: string;
  type?: string;
}

/** POST /api/workflows/[workflowId]/run?workspaceId=... — execute a workflow. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workflowId: string }> },
) {
  try {
    const { workflowId } = await params;
    const workspaceId = getWorkspaceId(request);
    const user = await requireUserFromRequest(request);
    await requirePermission(workspaceId, user.id, "workflow:write");

    const limited = rateLimit(
      `${user.id}:ai-workflow`,
      AI_RATE_LIMITS.workflow.limit,
      AI_RATE_LIMITS.workflow.windowMs,
    );
    if (!limited.allowed) throw AppError.rateLimited(MESSAGES.ai.rateLimited);

    const input = await parseJsonBody(request, runWorkflowSchema);

    const workflow = await prisma.aiWorkflow.findFirst({
      where: { id: workflowId, workspaceId },
    });
    if (!workflow) throw AppError.notFound(MESSAGES.workflow.notFound);

    const steps = (workflow.steps as unknown as WorkflowStep[]) ?? [];
    if (steps.length === 0) {
      throw AppError.validation("This workflow has no steps.");
    }

    let context = input.input || "";
    let totalTokens = 0;
    const outputs: Array<{ name: string; output: string }> = [];

    for (const step of steps) {
      const { text, usage } = await collectCompletion({
        system: WORKFLOW_SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Step: ${step.name}\nPrompt:\n${step.prompt}\n\nAccumulated context:\n${context}`,
          },
        ],
        model: workflow.model,
      });
      totalTokens += usage.tokens;
      outputs.push({ name: step.name, output: text });
      context += `\n\n## ${step.name}\n${text}`;
    }

    const credits = await consumeCredits(
      workspaceId,
      user.id,
      totalTokens,
      "AI_WORKFLOW",
      workflow.model,
    );

    await prisma.aiWorkflow.update({
      where: { id: workflowId },
      data: { lastRunAt: new Date() },
    });

    await recordActivity({
      workspaceId,
      actorId: user.id,
      action: "workflow.run",
      targetType: "workflow",
      targetId: workflowId,
      metadata: { steps: outputs.length, tokens: totalTokens },
    });

    logger.info("Workflow run completed", { workflowId, workspaceId, steps: outputs.length });

    return ok({ outputs, tokens: totalTokens, credits });
  } catch (error) {
    return fail(error);
  }
}

export async function GET() {
  return methodNotAllowed();
}
