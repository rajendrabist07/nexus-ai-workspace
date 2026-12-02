export interface AiCitation {
  type: "doc" | "task";
  id: string;
  title: string;
  excerpt: string;
}

export interface AiChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiCompletionOptions {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  history?: AiChatTurn[];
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
