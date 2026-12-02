import { z } from "zod";

export const createDocumentSchema = z.object({
  workspaceId: z.string().min(1),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(140, "Title must be under 140 characters"),
  content: z.string().max(100_000).default(""),
  parentId: z.string().optional().nullable(),
});

export const updateDocumentSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
  title: z.string().trim().min(1).max(140).optional(),
  content: z.string().max(100_000).optional(),
  isPublic: z.boolean().optional(),
});

export const deleteDocumentSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type DeleteDocumentInput = z.infer<typeof deleteDocumentSchema>;
