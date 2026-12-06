import { z } from "zod";

export const MAX_TEXT_ATTACHMENT_BYTES = 100 * 1024; // 100 KB extracted text/code
export const MAX_IMAGE_RAW_BYTES = 2.2 * 1024 * 1024; // ~2.2 MB raw (~3 MB base64)
export const MAX_IMAGE_DATA_URL_BYTES = 3 * 1024 * 1024; // 3 MB encoded data URL
export const MAX_ATTACHMENTS = 5;

export const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif"] as const;
export const DOCUMENT_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".csv", ".json"] as const;
export const CODE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".java",
  ".cpp",
  ".cc",
  ".c",
  ".h",
  ".hpp",
  ".go",
  ".rs",
  ".sql",
  ".html",
  ".css",
  ".scss",
  ".yaml",
  ".yml",
  ".xml",
  ".sh",
  ".toml",
] as const;

export const ALL_SUPPORTED_EXTENSIONS = [
  ...IMAGE_EXTENSIONS,
  ...DOCUMENT_EXTENSIONS,
  ...CODE_EXTENSIONS,
] as const;

export const SUPPORTED_ACCEPT_ATTR = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  ...ALL_SUPPORTED_EXTENSIONS,
].join(",");

export function getFileExtension(filename: string): string {
  const lower = filename.trim().toLowerCase();
  const dot = lower.lastIndexOf(".");
  return dot >= 0 ? lower.slice(dot) : "";
}

export function isSupportedAttachmentName(filename: string): boolean {
  const ext = getFileExtension(filename);
  return (ALL_SUPPORTED_EXTENSIONS as readonly string[]).includes(ext);
}

export function classifyAttachmentKind(
  filename: string,
  mimeType?: string,
): "image" | "document" | "code" {
  const ext = getFileExtension(filename);
  if (
    (IMAGE_EXTENSIONS as readonly string[]).includes(ext) ||
    mimeType?.startsWith("image/")
  ) {
    return "image";
  }
  if ((CODE_EXTENSIONS as readonly string[]).includes(ext)) {
    return "code";
  }
  return "document";
}

export function stripControlChars(input: string): string {
  // Preserve \t (\x09), \n (\x0A), \r (\x0D); strip other ASCII control chars & DEL
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}

export const aiAttachmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .refine(isSupportedAttachmentName, {
      message:
        "Unsupported file type. Upload images (PNG/JPG/WEBP/GIF), documents (PDF/DOCX/TXT/MD/CSV/JSON), or code files.",
    }),
  kind: z.enum(["image", "document", "code"]).default("document"),
  mimeType: z.string().trim().min(1).max(120).default("text/plain"),
  content: z
    .string()
    .max(MAX_TEXT_ATTACHMENT_BYTES, "Extracted attachment text exceeds 250 KB limit")
    .transform(stripControlChars)
    .default(""),
  dataUrl: z
    .string()
    .max(MAX_IMAGE_DATA_URL_BYTES, "Encoded image exceeds 3 MB limit")
    .refine(
      (val) =>
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(val),
      { message: "Invalid image data URL" },
    )
    .optional(),
  sizeBytes: z
    .number()
    .int()
    .min(0)
    .max(MAX_IMAGE_DATA_URL_BYTES, "Attachment exceeds size limit"),
}).superRefine((val, ctx) => {
  if (val.kind !== "image" && val.sizeBytes > MAX_TEXT_ATTACHMENT_BYTES) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sizeBytes"],
      message: "Text/document attachment exceeds 100 KB limit",
    });
  }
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
    .max(MAX_ATTACHMENTS, `Maximum ${MAX_ATTACHMENTS} attachments allowed`)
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
