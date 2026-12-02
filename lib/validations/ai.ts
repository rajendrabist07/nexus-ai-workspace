import { z } from "zod";

export const aiChatRequestSchema = z.object({
  workspaceId: z.string().min(1),
  threadId: z.string().optional().nullable(),
  model: z.string().default("nexus-reasoner-1"),
  message: z
    .string()
    .trim()
    .min(1, "Prompt cannot be empty")
    .max(8000, "Prompt exceeds 8000 characters"),
  mentions: z
    .array(
      z.object({
        type: z.enum(["doc", "task"]),
        id: z.string().min(1),
      }),
    )
    .max(10)
    .optional()
    .default([]),
});

export const aiAssistActionSchema = z.object({
  workspaceId: z.string().min(1),
  action: z.enum([
    "rewrite",
    "summarize",
    "translate",
    "translate_ne",
    "translate_es",
    "extract_tasks",
  ]),
  targetLanguage: z.string().trim().min(2).max(40).optional(),
  text: z.string().trim().min(1, "Select or provide text").max(20_000),
  model: z.string().default("nexus-reasoner-1"),
});

export type AiChatRequestInput = z.infer<typeof aiChatRequestSchema>;
export type AiAssistActionInput = z.infer<typeof aiAssistActionSchema>;
