import { prisma } from "@/lib/prisma/client";
import { generateAiCompletion } from "@/lib/ai/providers";
import {
  finalizeCredits,
  refundCredits,
  reserveCredits,
} from "@/services/billing.service";
import { requireWorkspaceRole } from "@/services/authz.service";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  parseWorkflowSteps,
  type CreateWorkflowInput,
  type RunWorkflowInput,
} from "@/lib/validations/workflow";

export interface WorkflowStepOutput {
  stepIndex: number;
  title: string;
  status: "COMPLETED" | "FAILED";
  output: string;
  tokens: number;
  engineLabel: string;
}

export async function getWorkflowsByWorkspace(
  workspaceId: string,
  userId?: string,
) {
  if (userId) {
    await requireWorkspaceRole(userId, workspaceId, "VIEWER");
  }
  try {
    return await prisma.aiWorkflow.findMany({
      where: {
        workspaceId,
        ...(userId
          ? {
              OR: [{ isShared: true }, { createdById: userId }],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: { select: { name: true, email: true } },
        runs: {
          orderBy: { createdAt: "desc" },
          take: 8,
        },
      },
    });
  } catch (error) {
    logger.warn("Failed to fetch workflows", "workflow.service", {
      error: String(error),
    });
    return [];
  }
}

export async function createWorkflow(
  userId: string,
  input: CreateWorkflowInput,
) {
  await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");

  return prisma.aiWorkflow.create({
    data: {
      workspaceId: input.workspaceId,
      createdById: userId,
      name: input.name,
      description: input.description,
      promptTemplate: input.promptTemplate,
      stepsJson: JSON.stringify(input.steps),
      isShared: input.isShared,
    },
    include: {
      createdBy: { select: { name: true, email: true } },
      runs: {
        orderBy: { createdAt: "desc" },
        take: 8,
      },
    },
  });
}

export async function executeWorkflow(userId: string, input: RunWorkflowInput) {
  await requireWorkspaceRole(userId, input.workspaceId, "MEMBER");

  const workflow = await prisma.aiWorkflow.findFirst({
    where: {
      id: input.workflowId,
      workspaceId: input.workspaceId,
      OR: [{ isShared: true }, { createdById: userId }],
    },
  });
  if (!workflow) {
    throw new AppError("NOT_FOUND", 404, "Workflow not found");
  }

  const steps = parseWorkflowSteps(workflow.stepsJson, workflow.promptTemplate);
  const cost = Math.max(1, Math.min(steps.length, 5));

  const reservation = await reserveCredits({
    workspaceId: input.workspaceId,
    userId,
    action: `WORKFLOW_RUN:${workflow.name}`,
    model: "nexus-reasoner-1",
    credits: cost,
  });

  const run = await prisma.workflowRun.create({
    data: {
      workflowId: workflow.id,
      workspaceId: input.workspaceId,
      userId,
      status: "RUNNING",
      input: input.input,
      outputsJson: "[]",
      creditsUsed: cost,
    },
  });

  const outputs: WorkflowStepOutput[] = [];
  let currentContext = input.input;
  let totalTokens = 0;
  let lastEngineLabel = "Deterministic demo engine";

  try {
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      const stepPrompt = step.instruction.includes("{{input}}")
        ? step.instruction.replace(/\{\{input\}\}/g, currentContext)
        : `${step.instruction}\n\nContext from previous step:\n${currentContext}`;

      const result = await generateAiCompletion({
        model: "nexus-reasoner-1",
        systemPrompt: `You are executing step ${i + 1} ("${step.title}") of workflow "${workflow.name}".`,
        userPrompt: stepPrompt,
      });

      totalTokens += result.tokens;
      lastEngineLabel = result.engineLabel;
      currentContext = result.content;

      outputs.push({
        stepIndex: i,
        title: step.title,
        status: "COMPLETED",
        output: result.content,
        tokens: result.tokens,
        engineLabel: result.engineLabel,
      });
    }

    await finalizeCredits({
      workspaceId: input.workspaceId,
      usageLogId: reservation.id,
      model: lastEngineLabel,
      tokens: totalTokens,
    });

    await prisma.workflowRun.updateMany({
      where: { id: run.id, workspaceId: input.workspaceId },
      data: {
        status: "COMPLETED",
        outputsJson: JSON.stringify(outputs),
      },
    });

    await prisma.aiWorkflow.updateMany({
      where: { id: workflow.id, workspaceId: input.workspaceId },
      data: { runCount: { increment: 1 } },
    });

    return {
      runId: run.id,
      content: currentContext,
      outputs,
      tokens: totalTokens,
      engineLabel: lastEngineLabel,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Workflow step failed";
    await refundCredits({
      workspaceId: input.workspaceId,
      usageLogId: reservation.id,
      credits: cost,
    });
    await prisma.workflowRun.updateMany({
      where: { id: run.id, workspaceId: input.workspaceId },
      data: {
        status: "FAILED",
        outputsJson: JSON.stringify(outputs),
        creditsUsed: 0,
        errorMessage: message,
      },
    });
    throw err;
  }
}
