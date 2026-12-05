import { z } from "zod";

export const MAX_ATTACHMENT_BYTES = 100 * 1024; // 100 KB
export const MAX_ATTACHMENTS = 3;

export function stripControlChars(input: string): string {
  // Preserve \t (\x09), \n (\x0A), \r (\x0D); strip other ASCII control chars & DEL
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}

export const aiAttachmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((n) => /\.(md|txt)$/i.test(n), {
      message: "Only .md and .txt attachments are allowed",
    }),
  content: z
    .string()
    .max(MAX_ATTACHMENT_BYTES, "Attachment exceeds 100 KB limit")
    .transform(stripControlChars),
  sizeBytes: z
    .number()
    .int()
    .min(0)
    .max(MAX_ATTACHMENT_BYTES, "Attachment exceeds 100 KB limit"),
});

export type AiAttachmentInput = z.infer<typeof aiAttachmentSchema>;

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
  attachments: z
    .array(aiAttachmentSchema)
    .max(MAX_ATTACHMENTS, "Maximum 3 attachments allowed")
    .optional()
    .default([]),
});

export const aiAssistActionSchema = z.object({
  workspaceId: z.string().min(1),
  documentId: z.string().min(1).optional(),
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
