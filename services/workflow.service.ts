import { prisma } from "@/lib/prisma/client";
import { generateAiCompletion } from "@/lib/ai/providers";
import { checkAndConsumeCredits } from "@/services/billing.service";
import { logger } from "@/lib/logger";
import type {
  CreateWorkflowInput,
  RunWorkflowInput,
} from "@/lib/validations/workflow";

export async function getWorkflowsByWorkspace(workspaceId: string) {
  try {
    return await prisma.aiWorkflow.findMany({
      where: { workspaceId },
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
  const workflow = await prisma.aiWorkflow.findFirst({
    where: { id: input.workflowId, workspaceId: input.workspaceId },
  });
  if (!workflow) {
    throw new Error("Workflow not found");
  }

  const compiledPrompt = workflow.promptTemplate.includes("{{input}}")
    ? workflow.promptTemplate.replace(/\{\{input\}\}/g, input.input)
    : `${workflow.promptTemplate}\n\nInput:\n${input.input}`;

  const result = await generateAiCompletion({
    model: "nexus-reasoner-1",
    systemPrompt: `Execute workflow "${workflow.name}".`,
    userPrompt: compiledPrompt,
  });

  await checkAndConsumeCredits({
    workspaceId: input.workspaceId,
    userId,
    action: `WORKFLOW_RUN:${workflow.name}`,
    model: result.model,
    tokens: result.tokens,
    credits: 2,
  });

  await prisma.aiWorkflow.update({
    where: { id: workflow.id },
    data: { runCount: { increment: 1 } },
  });

  return result;
}
