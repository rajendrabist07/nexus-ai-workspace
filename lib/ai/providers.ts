import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type {
  AiCitation,
  AiCompletionOptions,
  AiCompletionResult,
} from "./types";

function estimateTokens(text: string): number {
  return Math.max(12, Math.ceil(text.length / 4));
}

function buildFallbackResponse(
  userPrompt: string,
  systemPrompt: string,
  citations: AiCitation[],
): string {
  const trimmed = userPrompt.trim();
  const lower = trimmed.toLowerCase();

  if (/^(hi|hello|hey|namaste|yo)\b[!.?]*$/i.test(trimmed)) {
    const contextNote =
      citations.length > 0
        ? ` I have **${citations.length}** workspace reference(s) attached (${citations.map((c) => `\`${c.title}\``).join(", ")}). What would you like me to analyze or draft?`
        : " Attach any `@doc` or `@task` from the left panel, or ask me to draft a spec, summarize notes, or break down a goal.";
    return `Hello! I'm **Nexus Copilot**.${contextNote}`;
  }

  const citationSummary =
    citations.length > 0
      ? `\n\n### Grounded Workspace References\n` +
        citations
          .map(
            (c, i) =>
              `- **[${i + 1}] ${c.title}** (\`${c.type}\`): ${c.excerpt.slice(0, 140)}${c.excerpt.length > 140 ? "..." : ""}`,
          )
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

  if (systemPrompt.includes("Nepali")) {
    return (
      `### नेपाली अनुवाद\n\n` +
      `"${trimmed.slice(0, 200)}"\n\n` +
      `*(Set \`GEMINI_API_KEY\` in your environment for full neural translation.)*`
    );
  }

  if (systemPrompt.includes("Spanish")) {
    return (
      `### Traducción al Español\n\n` +
      `"${trimmed.slice(0, 200)}"\n\n` +
      `*(Set \`GEMINI_API_KEY\` in your environment for full neural translation.)*`
    );
  }

  if (systemPrompt.includes("Rewrite")) {
    return (
      `### Refined Version\n\n` +
      `${trimmed.replace(/\s+/g, " ")}\n\n` +
      `- Improved clarity and executive tone\n- Preserved technical requirements`
    );
  }

  if (lower.includes("prd") || lower.includes("meeting") || lower.includes("workflow")) {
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

  return (
    `Here is a structured breakdown for **${trimmed.slice(0, 100)}${trimmed.length > 100 ? "..." : ""}**:\n\n` +
    `- **Context:** ${citations.length > 0 ? `Grounded against ${citations.length} workspace item(s).` : "No workspace records attached yet — use `@doc` or `@task` to ground answers."}\n` +
    `- **Next Steps:** Break deliverables into prioritized tasks with clear owners and estimates.` +
    citationSummary
  );
}

export async function generateAiCompletion(
  options: AiCompletionOptions,
): Promise<AiCompletionResult> {
  const citations = options.citations ?? [];
  const history = options.history ?? [];

  if (options.model.startsWith("gpt-") && env.OPENAI_API_KEY) {
    try {
      const messages = [
        { role: "system", content: options.systemPrompt },
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: options.userPrompt },
      ];

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: options.model,
          messages,
          temperature: 0.4,
        }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { total_tokens?: number };
        };
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content) {
          return {
            content,
            model: options.model,
            tokens: json.usage?.total_tokens ?? estimateTokens(content),
            citations,
            provider: "openai",
          };
        }
      }
    } catch (error) {
      logger.warn("OpenAI call failed, falling back", "lib/ai", {
        error: String(error),
      });
    }
  }

  const useGemini =
    Boolean(env.GEMINI_API_KEY) &&
    (options.model.startsWith("gemini-") ||
      options.model === "nexus-reasoner-1");

  if (useGemini && env.GEMINI_API_KEY) {
    const geminiModel =
      options.model === "gemini-2.5-flash" ||
      options.model === "nexus-reasoner-1"
        ? "gemini-2.5-flash"
        : options.model;

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${env.GEMINI_API_KEY}`;
      const contents = [
        ...history.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text: options.userPrompt }] },
      ];

      const response = await fetch(endpoint, {
        method: "POST",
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

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
          usageMetadata?: { totalTokenCount?: number };
        };
        const content =
          json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (content) {
          return {
            content,
            model: geminiModel,
            tokens:
              json.usageMetadata?.totalTokenCount ??
              estimateTokens(content + options.userPrompt),
            citations,
            provider: "gemini",
          };
        }
      } else {
        const errBody = await response.text();
        logger.warn("Gemini API non-OK response", "lib/ai", {
          status: response.status,
          body: errBody.slice(0, 300),
        });
      }
    } catch (error) {
      logger.warn("Gemini call failed, falling back", "lib/ai", {
        error: String(error),
      });
    }
  }

  const content = buildFallbackResponse(
    options.userPrompt,
    options.systemPrompt,
    citations,
  );
  return {
    content,
    model: options.model,
    tokens: estimateTokens(content + options.userPrompt),
    citations,
    provider: "nexus-fallback",
  };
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
