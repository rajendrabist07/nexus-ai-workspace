import crypto from "crypto";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type {
  AiAttachmentImage,
  AiCitation,
  AiCompletionOptions,
  AiCompletionResult,
  AiProvider,
  AiProviderName,
  AiStreamChunk,
} from "./types";

function estimateTokens(text: string): number {
  return Math.max(12, Math.ceil(text.length / 4));
}

export function getEngineLabel(
  provider: AiProviderName,
  model?: string,
): string {
  if (provider === "gemini") {
    return model && model !== "nexus-reasoner-1" ? model : "Gemini 2.5 Flash";
  }
  if (provider === "openai") {
    return model || "GPT-4o Mini";
  }
  return "Deterministic demo engine";
}

function combineSignals(
  signal?: AbortSignal,
  timeoutMs = 30_000,
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeoutSignal;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([signal, timeoutSignal]);
  }
  return signal;
}

function buildOpenAiUserContent(
  userPrompt: string,
  images?: AiAttachmentImage[],
): string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }> {
  if (!images || images.length === 0) return userPrompt;
  return [
    { type: "text", text: userPrompt },
    ...images.map((img) => ({
      type: "image_url" as const,
      image_url: { url: img.dataUrl },
    })),
  ];
}

function buildGeminiUserParts(
  userPrompt: string,
  images?: AiAttachmentImage[],
): Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> {
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: userPrompt },
  ];
  for (const img of images ?? []) {
    const comma = img.dataUrl.indexOf(",");
    if (comma > 0) {
      const base64Data = img.dataUrl.slice(comma + 1);
      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: base64Data,
        },
      });
    }
  }
  return parts;
}

function buildDeterministicResponse(
  userPrompt: string,
  systemPrompt: string,
  citations: AiCitation[],
  images?: AiAttachmentImage[],
): string {
  const trimmed = userPrompt.trim();
  const lower = trimmed.toLowerCase();

  if (/^(hi|hello|hey|namaste|yo)\b[!.?]*$/i.test(trimmed)) {
    const contextNote =
      citations.length > 0
        ? ` I have **${citations.length}** workspace reference(s) attached (${citations.map((c) => `\`${c.title}\``).join(", ")}). What would you like me to analyze or draft?`
        : " Attach any `@doc` or `@task` from the left panel, or ask me to draft a spec, summarize notes, or break down a goal.";
    return `Hello! I'm **Nexus Copilot** *(Deterministic demo engine)*.${contextNote}`;
  }

  const citationSummary =
    citations.length > 0
      ? `\n\n### Grounded Workspace References\n` +
        citations
          .map((c, i) => {
            const sourceText = (c.fullContext ?? c.excerpt).trim();
            const preview = sourceText.slice(0, 600);
            return `- **[${i + 1}] ${c.title}** (\`${c.type}\`): ${preview}${sourceText.length > 600 ? "..." : ""}`;
          })
          .join("\n")
      : "";

  if (systemPrompt.includes("Summarize")) {
    const sentences = trimmed
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .slice(0, 4);
    return (
      `### Executive Summary\n\n` +
      (sentences.length > 0
        ? sentences.map((s) => `- ${s}`).join("\n")
        : `- ${trimmed.slice(0, 200)}`) +
      citationSummary
    );
  }

  if (systemPrompt.includes("Extract all actionable tasks")) {
    const lines = trimmed
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 4)
      .slice(0, 5);
    const items =
      lines.length > 0
        ? lines.map(
            (l, i) => `- [ ] **[P${(i % 3) + 1}]** ${l.replace(/^[-*]\s*/, "")}`,
          )
        : [`- [ ] **[P1]** Review and execute: ${trimmed.slice(0, 100)}`];
    return `### Extracted Action Items\n\n${items.join("\n")}${citationSummary}`;
  }

  if (systemPrompt.includes("Translate the text")) {
    return (
      `### Translation Preview (Demo Engine)\n\n` +
      `"${trimmed.slice(0, 200)}"\n\n` +
      `*(Configure \`GEMINI_API_KEY\` or \`OPENAI_API_KEY\` for live neural translation.)*`
    );
  }

  if (systemPrompt.includes("Rewrite")) {
    return (
      `### Refined Version\n\n` +
      `${trimmed.replace(/\s+/g, " ")}\n\n` +
      `- Improved clarity and executive tone\n- Preserved technical requirements`
    );
  }

  if (
    lower.includes("prd") ||
    lower.includes("meeting") ||
    lower.includes("workflow")
  ) {
    return (
      `### Structured Synthesis\n\n` +
      `1. **Objective:** ${trimmed.slice(0, 140)}\n` +
      `2. **Recommended Next Actions:**\n` +
      `   - Assign owner and target milestone in the Task Board\n` +
      `   - Link architectural decisions to Smart Docs\n` +
      `   - Track AI credit consumption in Team & Billing` +
      citationSummary
    );
  }

  const imageNotice =
    images && images.length > 0
      ? `\n\n### Attached Images (${images.length})\n` +
        images
          .map((img, i) => `- **[Image ${i + 1}]** \`${img.name}\` (\`${img.mimeType}\`)`)
          .join("\n") +
        `\n*(Demo engine active: configure \`GEMINI_API_KEY\` or \`OPENAI_API_KEY\` to run live Vision/OCR on attached images.)*`
      : "";

  return (
    `Here is a structured breakdown for **${trimmed.slice(0, 100)}${trimmed.length > 100 ? "..." : ""}**:\n\n` +
    `- **Context:** ${citations.length > 0 ? `Grounded against ${citations.length} workspace item(s).` : "No workspace records attached."}\n` +
    `- **Next Steps:** Break deliverables into prioritized tasks with clear owners and estimates.` +
    imageNotice +
    citationSummary
  );
}

const deterministicProvider: AiProvider = {
  name: "deterministic",
  async complete(options) {
    const citations = options.citations ?? [];
    const content = buildDeterministicResponse(
      options.userPrompt,
      options.systemPrompt,
      citations,
      options.images,
    );
    return {
      content,
      model: options.model,
      tokens: estimateTokens(content + options.userPrompt),
      citations,
      provider: "deterministic",
      engineLabel: getEngineLabel("deterministic", options.model),
    };
  },
  async *stream(options) {
    const res = await deterministicProvider.complete(options);
    const chunkSize = 24;
    for (let i = 0; i < res.content.length; i += chunkSize) {
      if (options.signal?.aborted) {
        yield { type: "error", message: "Generation aborted" };
        return;
      }
      yield { type: "token", text: res.content.slice(i, i + chunkSize) };
      await new Promise((r) => setTimeout(r, 8));
    }
    yield { type: "done", tokens: res.tokens };
  },
};

const openaiProvider: AiProvider = {
  name: "openai",
  async complete(options) {
    const citations = options.citations ?? [];
    const signal = combineSignals(options.signal, options.timeoutMs);
    const messages = [
      { role: "system", content: options.systemPrompt },
      ...(options.history ?? []).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: "user", content: buildOpenAiUserContent(options.userPrompt, options.images) },
    ];

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages,
        temperature: 0.4,
        ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error("OpenAI returned empty content");
    }

    return {
      content,
      model: options.model,
      tokens: json.usage?.total_tokens ?? estimateTokens(content),
      citations,
      provider: "openai",
      engineLabel: getEngineLabel("openai", options.model),
    };
  },
  async *stream(options) {
    const signal = combineSignals(options.signal, options.timeoutMs);
    const messages = [
      { role: "system", content: options.systemPrompt },
      ...(options.history ?? []).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: "user", content: buildOpenAiUserContent(options.userPrompt, options.images) },
    ];

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages,
        temperature: 0.4,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`OpenAI stream error: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let totalText = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") {
          yield {
            type: "done",
            tokens: estimateTokens(totalText + options.userPrompt),
          };
          return;
        }
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            totalText += delta;
            yield { type: "token", text: delta };
          }
        } catch {
          // ignore partial SSE chunks
        }
      }
    }

    yield {
      type: "done",
      tokens: estimateTokens(totalText + options.userPrompt),
    };
  },
};

function resolveGeminiModel(model: string): string {
  return model === "gemini-2.5-flash" || model === "nexus-reasoner-1"
    ? "gemini-2.5-flash"
    : model;
}

const geminiProvider: AiProvider = {
  name: "gemini",
  async complete(options) {
    const citations = options.citations ?? [];
    const geminiModel = resolveGeminiModel(options.model);
    const signal = combineSignals(options.signal, options.timeoutMs);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${env.GEMINI_API_KEY}`;

    const contents = [
      ...(options.history ?? []).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: buildGeminiUserParts(options.userPrompt, options.images) },
    ];

    const response = await fetch(endpoint, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 2048,
          ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: { totalTokenCount?: number };
    };
    const content = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!content) {
      throw new Error("Gemini returned empty content");
    }

    return {
      content,
      model: geminiModel,
      tokens:
        json.usageMetadata?.totalTokenCount ??
        estimateTokens(content + options.userPrompt),
      citations,
      provider: "gemini",
      engineLabel: getEngineLabel("gemini", geminiModel),
    };
  },
  async *stream(options) {
    const geminiModel = resolveGeminiModel(options.model);
    const signal = combineSignals(options.signal, options.timeoutMs);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:streamGenerateContent?alt=sse&key=${env.GEMINI_API_KEY}`;

    const contents = [
      ...(options.history ?? []).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: buildGeminiUserParts(options.userPrompt, options.images) },
    ];

    const response = await fetch(endpoint, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`Gemini stream error: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let totalText = "";
    let reportedTokens = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        try {
          const parsed = JSON.parse(payload) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
            usageMetadata?: { totalTokenCount?: number };
          };
          const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            totalText += text;
            yield { type: "token", text };
          }
          if (parsed.usageMetadata?.totalTokenCount) {
            reportedTokens = parsed.usageMetadata.totalTokenCount;
          }
        } catch {
          // ignore partial SSE chunks
        }
      }
    }

    yield {
      type: "done",
      tokens: reportedTokens || estimateTokens(totalText + options.userPrompt),
    };
  },
};

export function resolveAiProvider(model: string): AiProvider {
  if (model.startsWith("gpt-") && env.OPENAI_API_KEY) {
    return openaiProvider;
  }
  if (
    env.GEMINI_API_KEY &&
    (model.startsWith("gemini-") || model === "nexus-reasoner-1")
  ) {
    return geminiProvider;
  }
  return deterministicProvider;
}

function isRetryableProviderError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|500|502|503|504)\b/.test(msg);
}

async function withBoundedRetry<T>(
  fn: () => Promise<T>,
  signal?: AbortSignal,
  maxRetries = 2,
): Promise<T> {
  let attempt = 0;
  while (true) {
    if (signal?.aborted) {
      throw new Error("Request aborted");
    }
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxRetries || !isRetryableProviderError(err) || signal?.aborted) {
        throw err;
      }
      const backoffMs = 200 * Math.pow(2, attempt) + crypto.randomInt(40, 180);
      attempt += 1;
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
}

export function resolveFallbackProvider(primary: AiProviderName): AiProvider | null {
  if (primary === "gemini" && env.OPENAI_API_KEY) return openaiProvider;
  if (primary === "openai" && env.GEMINI_API_KEY) return geminiProvider;
  return null;
}

const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 30_000;

interface CircuitRecord {
  failures: number;
  openedAt: number | null;
}

const circuitBreakers: Record<"gemini" | "openai", CircuitRecord> = {
  gemini: { failures: 0, openedAt: null },
  openai: { failures: 0, openedAt: null },
};

export function getCircuitBreakerState(
  provider: AiProviderName,
): "CLOSED" | "OPEN" | "HALF_OPEN" {
  if (provider === "deterministic") return "CLOSED";
  const rec = circuitBreakers[provider];
  if (rec.openedAt === null) return "CLOSED";
  if (Date.now() - rec.openedAt >= CIRCUIT_OPEN_MS) {
    return "HALF_OPEN";
  }
  return "OPEN";
}

export function isProviderCircuitOpen(provider: AiProviderName): boolean {
  return getCircuitBreakerState(provider) === "OPEN";
}

export function recordProviderSuccess(provider: AiProviderName): void {
  if (provider === "deterministic") return;
  circuitBreakers[provider] = { failures: 0, openedAt: null };
}

export function recordProviderFailure(provider: AiProviderName): void {
  if (provider === "deterministic") return;
  const rec = circuitBreakers[provider];
  rec.failures += 1;
  if (rec.failures >= CIRCUIT_FAILURE_THRESHOLD) {
    rec.openedAt = Date.now();
  }
}

export function resetCircuitBreakers(): void {
  circuitBreakers.gemini = { failures: 0, openedAt: null };
  circuitBreakers.openai = { failures: 0, openedAt: null };
}

export async function generateAiCompletion(
  options: AiCompletionOptions,
): Promise<AiCompletionResult> {
  const primary = resolveAiProvider(options.model);
  if (primary.name === "deterministic") {
    return deterministicProvider.complete(options);
  }

  if (!isProviderCircuitOpen(primary.name)) {
    try {
      const res = await withBoundedRetry(
        () => primary.complete(options),
        options.signal,
      );
      recordProviderSuccess(primary.name);
      return res;
    } catch (error) {
      recordProviderFailure(primary.name);
      logger.warn(`${primary.name} call failed, checking fallback`, "lib/ai", {
        error: error instanceof Error ? error.message : String(error),
        circuitState: getCircuitBreakerState(primary.name),
      });
    }
  } else {
    logger.warn(`${primary.name} circuit OPEN, routing to fallback`, "lib/ai");
  }

  const secondary = resolveFallbackProvider(primary.name);
  if (secondary && !options.signal?.aborted && !isProviderCircuitOpen(secondary.name)) {
    try {
      const res = await secondary.complete({
        ...options,
        model: secondary.name === "openai" ? "gpt-4o-mini" : "gemini-2.5-flash",
      });
      recordProviderSuccess(secondary.name);
      return res;
    } catch (secondaryError) {
      recordProviderFailure(secondary.name);
      logger.warn(`${secondary.name} fallback failed`, "lib/ai", {
        error:
          secondaryError instanceof Error
            ? secondaryError.message
            : String(secondaryError),
      });
    }
  }
  return deterministicProvider.complete(options);
}

export async function* streamAiCompletion(
  options: AiCompletionOptions,
): AsyncGenerator<
  AiStreamChunk & { provider?: AiProviderName; engineLabel?: string },
  void,
  unknown
> {
  const primary = resolveAiProvider(options.model);
  const provider =
    primary.name !== "deterministic" && isProviderCircuitOpen(primary.name)
      ? (resolveFallbackProvider(primary.name) ?? deterministicProvider)
      : primary;
  let emittedToken = false;
  try {
    for await (const chunk of provider.stream(options)) {
      if (chunk.type === "token" && chunk.text) {
        emittedToken = true;
      }
      yield {
        ...chunk,
        provider: provider.name,
        engineLabel: getEngineLabel(provider.name, options.model),
      };
    }
    recordProviderSuccess(provider.name);
  } catch (error) {
    if (options.signal?.aborted || emittedToken) {
      yield {
        type: "error",
        message: options.signal?.aborted
          ? "Request aborted"
          : "Stream interrupted",
        provider: provider.name,
        engineLabel: getEngineLabel(provider.name, options.model),
      };
      return;
    }
    recordProviderFailure(provider.name);
    logger.warn(`${provider.name} stream failed, checking fallback`, "lib/ai", {
      error: error instanceof Error ? error.message : String(error),
    });
    const secondary = resolveFallbackProvider(provider.name);
    if (secondary) {
      try {
        const secModel =
          secondary.name === "openai" ? "gpt-4o-mini" : "gemini-2.5-flash";
        for await (const chunk of secondary.stream({
          ...options,
          model: secModel,
        })) {
          if (chunk.type === "token" && chunk.text) emittedToken = true;
          yield {
            ...chunk,
            provider: secondary.name,
            engineLabel: getEngineLabel(secondary.name, secModel),
          };
        }
        return;
      } catch (secErr) {
        if (options.signal?.aborted || emittedToken) {
          yield {
            type: "error",
            message: options.signal?.aborted
              ? "Request aborted"
              : "Stream interrupted",
            provider: secondary.name,
            engineLabel: getEngineLabel(secondary.name, options.model),
          };
          return;
        }
        logger.warn(`${secondary.name} stream fallback failed`, "lib/ai", {
          error: secErr instanceof Error ? secErr.message : String(secErr),
        });
      }
    }
    for await (const chunk of deterministicProvider.stream(options)) {
      yield {
        ...chunk,
        provider: "deterministic",
        engineLabel: getEngineLabel("deterministic", options.model),
      };
    }
  }
}

export function createTextStream(
  text: string,
  chunkSize = 24,
  delayMs = 10,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let i = 0; i < text.length; i += chunkSize) {
        const chunk = text.slice(i, i + chunkSize);
        controller.enqueue(encoder.encode(chunk));
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
      controller.close();
    },
  });
}
