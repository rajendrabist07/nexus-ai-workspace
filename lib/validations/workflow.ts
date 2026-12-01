import { z } from "zod";

export const createWorkflowSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(4).max(300),
  promptTemplate: z.string().trim().min(5).max(8000),
  steps: z.array(z.string().trim().min(1)).min(1).max(10).default([]),
  isShared: z.boolean().default(true),
});

export const runWorkflowSchema = z.object({
  workspaceId: z.string().min(1),
  workflowId: z.string().min(1),
  input: z.string().trim().min(1, "Provide input data for the workflow").max(15000),
});

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type RunWorkflowInput = z.infer<typeof runWorkflowSchema>;
