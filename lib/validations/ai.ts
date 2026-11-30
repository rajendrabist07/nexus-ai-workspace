import { z } from "zod";

export const createThreadSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.enum(["CHAT", "TASK_BREAKDOWN", "SUMMARY"]).default("CHAT"),
  model: z.string().max(80).optional(),
});

export const sendMessageSchema = z.object({
  threadId: z.string().min(1),
  content: z.string().min(1, "Message cannot be empty").max(20000),
  model: z.string().max(80).optional(),
  references: z
    .array(
      z.object({
        type: z.enum(["document", "task", "project", "member"]),
        id: z.string().min(1),
        title: z.string().max(200).optional(),
      }),
    )
    .max(20)
    .default([]),
});

/** Rewrite/summarize/translate actions on selected document text. */
export const aiRewriteSchema = z.object({
  instruction: z.string().min(1).max(500),
  text: z.string().min(1).max(50000),
  style: z.enum(["concise", "detailed", "professional", "casual"]).default("concise"),
});

export const aiBreakdownSchema = z.object({
  goal: z.string().min(1).max(2000),
  projectId: z.string().min(1),
  count: z.coerce.number().int().min(1).max(30).default(5),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(1000).optional().or(z.literal("")),
  steps: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        prompt: z.string().min(1).max(8000),
        type: z.enum(["prompt", "tool", "condition"]).default("prompt"),
      }),
    )
    .min(1, "A workflow needs at least one step")
    .max(20),
  model: z.string().max(80).optional(),
  isShared: z.boolean().default(false),
});

export const runWorkflowSchema = z.object({
  workflowId: z.string().min(1),
  input: z.string().max(20000).default(""),
});

export type CreateThreadInput = z.infer<typeof createThreadSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type AiRewriteInput = z.infer<typeof aiRewriteSchema>;
export type AiBreakdownInput = z.infer<typeof aiBreakdownSchema>;
export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type RunWorkflowInput = z.infer<typeof runWorkflowSchema>;
