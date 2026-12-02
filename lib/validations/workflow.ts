import { z } from "zod";

export const workflowStepSchema = z.object({
  title: z.string().trim().min(1, "Step title is required").max(120),
  instruction: z.string().trim().min(1, "Step instruction is required").max(4000),
});

export type WorkflowStep = z.infer<typeof workflowStepSchema>;

export const createWorkflowSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(4).max(300),
  promptTemplate: z.string().trim().min(5).max(8000),
  steps: z.array(workflowStepSchema).min(1).max(8),
  isShared: z.boolean().default(true),
});

export const runWorkflowSchema = z.object({
  workspaceId: z.string().min(1),
  workflowId: z.string().min(1),
  input: z.string().trim().min(1, "Provide input data for the workflow").max(15000),
});

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type RunWorkflowInput = z.infer<typeof runWorkflowSchema>;

export function parseWorkflowSteps(
  stepsJson: string,
  fallbackPrompt: string,
): WorkflowStep[] {
  try {
    const raw = JSON.parse(stepsJson) as unknown;
    const structured = z.array(workflowStepSchema).min(1).safeParse(raw);
    if (structured.success) {
      return structured.data;
    }
    const legacyStrings = z.array(z.string().trim().min(1)).min(1).safeParse(raw);
    if (legacyStrings.success) {
      return legacyStrings.data.map((title, idx) => ({
        title,
        instruction:
          idx === 0
            ? fallbackPrompt
            : `Refine and structure the previous step output for: ${title}`,
      }));
    }
  } catch {
    // Fallback to single step from promptTemplate
  }
  return [
    {
      title: "Execute Prompt Template",
      instruction: fallbackPrompt,
    },
  ];
}
