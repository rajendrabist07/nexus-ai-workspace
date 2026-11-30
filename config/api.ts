/**
 * API surface configuration: AI provider settings and billing provider flags.
 * All values are validated and normalized in `lib/env.ts`; this module exposes
 * a typed, read-only view consumed by the AI engine and billing routes.
 */

export type AiProviderKind = "openai-compatible" | "mock";

export interface AiProviderConfig {
  kind: AiProviderKind;
  /** Base URL for OpenAI-compatible endpoints (empty → mock). */
  baseUrl: string;
  /** API key; empty → mock. */
  apiKey: string;
  /** Default model identifier. */
  model: string;
  /** Max tokens per completion. */
  maxTokens: number;
  /** Request timeout in milliseconds. */
  timeoutMs: number;
}

function normalizeBaseUrl(raw: string | undefined): string {
  if (!raw) return "";
  return raw.replace(/\/+$/, "");
}

export function getAiProviderConfig(): AiProviderConfig {
  const baseUrl = normalizeBaseUrl(process.env.AI_BASE_URL);
  const apiKey = process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
  const model = process.env.AI_MODEL ?? "gpt-4o-mini";
  const maxTokens = Number.parseInt(process.env.AI_MAX_TOKENS ?? "2048", 10);

  const enabled = baseUrl && apiKey;

  return {
    kind: enabled ? "openai-compatible" : "mock",
    baseUrl,
    apiKey,
    model: enabled ? model : "nexus-mock",
    maxTokens: Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : 2048,
    timeoutMs: 60_000,
  };
}

/** Human-readable label for the active provider, shown in the UI. */
export function getAiProviderLabel(): string {
  const config = getAiProviderConfig();
  return config.kind === "mock" ? "Nexus Mock (offline)" : config.model;
}
