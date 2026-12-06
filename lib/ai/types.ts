export type AiProviderName = "openai" | "gemini" | "deterministic";

export interface AiCitation {
  type: "doc" | "task";
  id: string;
  title: string;
  excerpt: string;
  fullContext?: string;
  snippetRange?: string;
}

export interface AiChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiAttachmentImage {
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface AiCompletionOptions {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  history?: AiChatTurn[];
  citations?: AiCitation[];
  images?: AiAttachmentImage[];
  signal?: AbortSignal;
  timeoutMs?: number;
  jsonMode?: boolean;
}

export interface AiCompletionResult {
  content: string;
  model: string;
  tokens: number;
  citations: AiCitation[];
  provider: AiProviderName;
  engineLabel: string;
}

export interface AiStreamChunk {
  type: "token" | "done" | "error";
  text?: string;
  tokens?: number;
  message?: string;
}

export interface AiProvider {
  readonly name: AiProviderName;
  complete(options: AiCompletionOptions): Promise<AiCompletionResult>;
  stream(options: AiCompletionOptions): AsyncGenerator<AiStreamChunk, void, unknown>;
}

export interface GeneratedSubtask {
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  estimatedHours: number;
  order: number;
  tags: string;
}
