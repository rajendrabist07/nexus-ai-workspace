import { z } from "zod";

export const DOCUMENT_FORMATS = ["MARKDOWN", "JSON"] as const;

export const createDocumentSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title must be at most 200 characters"),
  content: z.union([z.string(), z.record(z.string(), z.unknown())]).default(""),
  parentId: z.string().min(1).optional().or(z.literal("")),
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional()
    .or(z.literal("")),
  contentFormat: z.enum(DOCUMENT_FORMATS).default("MARKDOWN"),
  isPublic: z.boolean().default(false),
  tags: z.array(z.string().min(1).max(40)).max(20).default([]),
});

export const updateDocumentSchema = createDocumentSchema.partial();

export const updateDocumentContentSchema = z.object({
  content: z.union([z.string(), z.record(z.string(), z.unknown())]),
  changeNote: z.string().max(200).optional(),
});

export const shareDocumentSchema = z.object({
  isPublic: z.boolean(),
});

export const listDocumentsQuerySchema = z.object({
  parentId: z.string().min(1).optional(),
  q: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type UpdateDocumentContentInput = z.infer<
  typeof updateDocumentContentSchema
>;
export type ShareDocumentInput = z.infer<typeof shareDocumentSchema>;
