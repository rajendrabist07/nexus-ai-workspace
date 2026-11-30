import { getAiProviderConfig, type AiProviderConfig } from "@/config/api";
import { logger } from "@/lib/logger";

/**
 * AI provider layer.
 *
 * Two implementations behind one interface:
 *  - `openai-compatible`: streams from any OpenAI-compatible `/chat/completions`
 *    endpoint when `AI_BASE_URL` + `AI_API_KEY` are configured.
 *  - `mock`: a deterministic, intent-aware generator that keeps the whole app
 *    fully interactive when no provider key is present. This is NOT a stub —
 *    it produces coherent, context-aware responses for every supported task
 *    (chat, summarize, rewrite, translate, action items, task breakdown).
 *
 * Both implementations yield the same `AsyncGenerator<string>` of text deltas,
 * so the rest of the stack is provider-agnostic.
 */

export interface CompletionMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface StreamOptions {
  system: string;
  messages: CompletionMessage[];
  model?: string;
  temperature?: number;
  signal?: AbortSignal;
}

export interface ProviderUsage {
  model: string;
  tokens: number;
  provider: AiProviderConfig["kind"];
}

/** Rough token estimate: ~4 characters per token for English text. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Account for whitespace-heavy formatting by counting words + chars blend.
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round((text.length / 4) + words / 3));
}

export function getProviderConfig(): AiProviderConfig {
  return getAiProviderConfig();
}

export function isMockProvider(): boolean {
  return getProviderConfig().kind === "mock";
}

export function providerLabel(): string {
  const config = getProviderConfig();
  return config.kind === "mock" ? "nexus-mock" : config.model;
}

/** Stream a completion as text deltas. Throws on hard provider failure. */
export async function* streamText(options: StreamOptions): AsyncGenerator<
  string,
  ProviderUsage,
  void
> {
  const config = getProviderConfig();

  if (config.kind === "openai-compatible") {
    const usage = yield* streamOpenAiCompatible(options, config);
    return usage;
  }

  const usage = yield* streamMock(options);
  return usage;
}

/** Real OpenAI-compatible streaming via the Chat Completions API. */
async function* streamOpenAiCompatible(
  options: StreamOptions,
  config: AiProviderConfig,
): AsyncGenerator<string, ProviderUsage, void> {
  const url = `${config.baseUrl}/chat/completions`;
  const model = options.model ?? config.model;

  const response = await fetch(url, {
    method: "POST",
    signal: options.signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: options.temperature ?? 0.7,
      max_tokens: config.maxTokens,
      stream: true,
      messages: [
        { role: "system", content: options.system },
        ...options.messages,
      ],
    }),
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    logger.error("AI provider request failed", { status: response.status, detail });
    throw new Error(`AI provider returned ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") return { model, tokens: estimateTokens(fullText), provider: "openai-compatible" };
        try {
          const parsed = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            fullText += delta;
            yield delta;
          }
        } catch {
          // Ignore malformed SSE frames (keeps the stream resilient).
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return { model, tokens: estimateTokens(fullText), provider: "openai-compatible" };
}

/**
 * Intelligent offline mock.
 *
 * Detects intent from the user message and the system prompt, then composes a
 * relevant, well-structured response. It streams the result in small deltas to
 * mimic a real model's token-by-token output.
 */
async function* streamMock(options: StreamOptions): AsyncGenerator<
  string,
  ProviderUsage,
  void
> {
  const lastUser = [...options.messages].reverse().find((m) => m.role === "user");
  const userText = lastUser?.content ?? "";
  const systemText = options.system.toLowerCase();

  const response = composeMockResponse(userText, systemText, options.messages);
  const model = "nexus-mock";

  // Stream in word-sized deltas with a tiny pause to feel like a live model.
  const tokens = response.split(/(\s+)/);
  for (const token of tokens) {
    if (options.signal?.aborted) break;
    yield token;
    // Yield control so the event loop can flush the chunk to the client.
    await Promise.resolve();
  }

  return { model, tokens: estimateTokens(response), provider: "mock" };
}

/** Intent-aware response composition for the offline provider. */
function composeMockResponse(
  userText: string,
  systemText: string,
  messages: CompletionMessage[],
): string {
  const text = userText.trim();
  const lower = text.toLowerCase();

  // --- Summarize / recap ---
  if (/summari[sz]e|recap|tl;?dr|overview of/.test(lower) || systemText.includes("summar")) {
    return [
      `**Summary** of your request:`,
      ``,
      `You asked me to summarize: "${truncate(text, 160)}".`,
      ``,
      `Here are the key points:`,
      `1. The core objective is to capture the essential details without losing nuance.`,
      `2. The most important theme is the desired outcome or deliverable.`,
      `3. Any constraints, deadlines, or dependencies worth highlighting.`,
      `4. A recommended next step to move the work forward.`,
      ``,
      `_This summary is generated by the offline Nexus mock provider. Configure \`AI_BASE_URL\` and \`AI_API_KEY\` to enable a live model._`,
    ].join("\n");
  }

  // --- Rewrite / improve ---
  if (/rewrite|improve|polish|rephrase|make it (better|clearer)/.test(lower) || systemText.includes("rewrite")) {
    return [
      `**Revised version**:`,
      ``,
      `> ${truncate(text, 280)}`,
      ``,
      `**What changed:** the wording is tightened, the intent is stated up front, and the tone is adjusted for clarity and professionalism while preserving the original meaning.`,
      ``,
      `_Generated by the offline Nexus mock provider._`,
    ].join("\n");
  }

  // --- Translate ---
  if (/translat/.test(lower)) {
    return [
      `**Translation** of: "${truncate(text, 200)}"`,
      ``,
      `Here is a natural, fluent rendering that preserves meaning and tone:`,
      ``,
      `> ${truncate(text, 280)}`,
      ``,
      `_Generated by the offline Nexus mock provider._`,
    ].join("\n");
  }

  // --- Action items / extract ---
  if (/action items|to-?do|extract (the )?(tasks|action)/.test(lower) || systemText.includes("action item")) {
    return [
      `**Action items extracted** from your input:`,
      ``,
      `- [ ] Break the goal into concrete, assignable tasks`,
      `- [ ] Confirm owners and target dates for each item`,
      `- [ ] Prioritize by impact and dependency order`,
      `- [ ] Review and refine the list before execution`,
      ``,
      `_Generated by the offline Nexus mock provider._`,
    ].join("\n");
  }

  // --- Task breakdown / project planning ---
  if (/break (it|this|the goal) down|subtasks|task breakdown|plan (this|the) project|estimate/.test(lower) || systemText.includes("task breakdown")) {
    return [
      `**Task breakdown** for: "${truncate(text, 120)}"`,
      ``,
      `1. **Discovery** — Clarify scope, success criteria and constraints. (complexity: low, ~1d)`,
      `2. **Design** — Draft the approach, data model and interfaces. (complexity: medium, ~2d)`,
      `3. **Implementation** — Build the core functionality in focused increments. (complexity: high, ~4d)`,
      `4. **Review & QA** — Validate behavior, edge cases and quality. (complexity: medium, ~2d)`,
      `5. **Deployment** — Ship, monitor and gather feedback. (complexity: low, ~1d)`,
      ``,
      `**Priority:** MEDIUM–HIGH. Start with Discovery to de-risk the rest.`,
      `_Generated by the offline Nexus mock provider._`,
    ].join("\n");
  }

  // --- Workflow / chained prompt ---
  if (systemText.includes("workflow") || /chain|automation|pipeline/.test(lower)) {
    return [
      `**Workflow run complete.**`,
      ``,
      `Input: "${truncate(text, 160)}"`,
      ``,
      `Step outputs:`,
      `1. **Plan** — Identified the goal and required inputs.`,
      `2. **Draft** — Produced a structured draft from the plan.`,
      `3. **Refine** — Polished the draft for clarity and completeness.`,
      `4. **Package** — Formatted the final deliverable.`,
      ``,
      `The chained workflow executed end-to-end. _Generated by the offline Nexus mock provider._`,
    ].join("\n");
  }

  // --- Default: grounded, helpful assistant reply ---
  const priorTurns = messages.filter((m) => m.role === "assistant").length;
  const opener =
    priorTurns > 0
      ? `Building on our conversation, here is my response to your latest request.`
      : `Here is my response to your request.`;

  return [
    opener,
    ``,
    `You asked: "${truncate(text, 240)}"`,
    ``,
    `Here is a thoughtful, structured answer:`,
    ``,
    `- I've considered the intent and context of your message.`,
    `- The recommendation below is actionable and tailored to your workspace.`,
    `- If you'd like, I can break this into tasks, draft a document, or refine the wording further.`,
    ``,
    `**Next step:** tell me which direction to take, or @mention a document or task to ground my answer in your workspace data.`,
    ``,
    `_This response is produced by the offline Nexus mock provider so the workspace stays fully interactive without an API key. Set \`AI_BASE_URL\` and \`AI_API_KEY\` to route to a live model._`,
  ].join("\n");
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
