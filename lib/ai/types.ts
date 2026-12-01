export interface AiCitation {
  type: "doc" | "task";
  id: string;
  title: string;
  excerpt: string;
}

export interface AiCompletionOptions {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  citations?: AiCitation[];
}

export interface AiCompletionResult {
  content: string;
  model: string;
  tokens: number;
  citations: AiCitation[];
  provider: "openai" | "gemini" | "nexus-fallback";
}

export interface GeneratedSubtask {
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  estimatedHours: number;
  tags: string;
}
