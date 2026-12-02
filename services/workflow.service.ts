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
import type {
  CreateWorkflowInput,
  RunWorkflowInput,
} from "@/lib/validations/workflow";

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

  const compiledPrompt = workflow.promptTemplate.includes("{{input}}")
    ? workflow.promptTemplate.replace(/\{\{input\}\}/g, input.input)
    : `${workflow.promptTemplate}\n\nInput:\n${input.input}`;

  const cost = 2;
  const reservation = await reserveCredits({
    workspaceId: input.workspaceId,
    userId,
    action: `WORKFLOW_RUN:${workflow.name}`,
    model: "nexus-reasoner-1",
    credits: cost,
  });

  try {
    const result = await generateAiCompletion({
      model: "nexus-reasoner-1",
      systemPrompt: `Execute workflow "${workflow.name}".`,
      userPrompt: compiledPrompt,
    });

    await finalizeCredits({
      usageLogId: reservation.id,
      model: result.model,
      tokens: result.tokens,
    });

    await prisma.aiWorkflow.updateMany({
      where: { id: workflow.id, workspaceId: input.workspaceId },
      data: { runCount: { increment: 1 } },
    });

    return result;
  } catch (err) {
    await refundCredits({
      workspaceId: input.workspaceId,
      usageLogId: reservation.id,
      credits: cost,
    });
    throw err;
  }
}
