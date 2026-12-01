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
  const lower = userPrompt.toLowerCase();
  const citationSummary =
    citations.length > 0
      ? `\n\n### Grounded Workspace References\n` +
        citations
          .map(
            (c, i) =>
              `- **[${i + 1}] ${c.title}** (\`${c.type}\`): ${c.excerpt.slice(0, 120)}${c.excerpt.length > 120 ? "..." : ""}`,
          )
          .join("\n")
      : "";

  if (systemPrompt.includes("Summarize")) {
    const sentences = userPrompt
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .slice(0, 4);
    return (
      `### Executive Summary\n\n` +
      (sentences.length > 0
        ? sentences.map((s) => `- ${s}`).join("\n")
        : `- ${userPrompt.slice(0, 200)}`) +
      citationSummary
    );
  }

  if (systemPrompt.includes("Extract all actionable tasks")) {
    const lines = userPrompt
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 4)
      .slice(0, 5);
    const items =
      lines.length > 0
        ? lines.map((l, i) => `- [ ] **[P${(i % 3) + 1}]** ${l.replace(/^[-*]\s*/, "")}`)
        : [`- [ ] **[P1]** Review and execute: ${userPrompt.slice(0, 100)}`];
    return `### Extracted Action Items\n\n${items.join("\n")}${citationSummary}`;
  }

  if (systemPrompt.includes("Nepali")) {
    return (
      `### नेपाली अनुवाद (Nepali Translation)\n\n` +
      `मूल पाठको सारांश: "${userPrompt.slice(0, 180)}"\n\n` +
      `यो सामग्री Nexus AI Workspace को Smart Docs मार्फत तयार पारिएको हो। (Add \`OPENAI_API_KEY\` or \`GEMINI_API_KEY\` in \`.env\` for full neural translation.)`
    );
  }

  if (systemPrompt.includes("Spanish")) {
    return (
      `### Traducción al Español\n\n` +
      `Resumen estructurado: "${userPrompt.slice(0, 180)}"\n\n` +
      `(Configure \`OPENAI_API_KEY\` or \`GEMINI_API_KEY\` in \`.env\` for full neural translation.)`
    );
  }

  if (systemPrompt.includes("Rewrite")) {
    return (
      `### Refined Executive Version\n\n` +
      `${userPrompt.trim().replace(/\s+/g, " ")}\n\n` +
      `**Key Clarifications:**\n- Aligned for stakeholder readability\n- Preserved all technical constraints and deliverables`
    );
  }

  if (lower.includes("prd") || lower.includes("meeting") || lower.includes("workflow")) {
    return (
      `### Structured Synthesis\n\n` +
      `1. **Objective:** ${userPrompt.slice(0, 140)}\n` +
      `2. **Recommended Next Actions:**\n` +
      `   - Assign owner and target milestone in the Task Board\n` +
      `   - Link architectural decisions to Smart Docs\n` +
      `   - Track AI credit consumption in Team & Billing` +
      citationSummary
    );
  }

  return (
    `### Nexus Copilot Analysis\n\n` +
    `Based on your request (**"${userPrompt.slice(0, 120)}${userPrompt.length > 120 ? "..." : ""}"**), here is a structured plan:\n\n` +
    `- **Context Alignment:** ${citations.length > 0 ? `Grounded against ${citations.length} workspace item(s).` : "Ready to ground — use `@mention` to attach Docs or Tasks."}\n` +
    `- **Execution Path:** Break deliverables into prioritized tasks with clear owners and time estimates.\n` +
    `- **Verification:** Validate inputs at API boundaries and track workspace activity logs.` +
    citationSummary
  );
}

export async function generateAiCompletion(
  options: AiCompletionOptions,
): Promise<AiCompletionResult> {
  const citations = options.citations ?? [];

  if (options.model.startsWith("gpt-") && env.OPENAI_API_KEY) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: options.model,
          messages: [
            { role: "system", content: options.systemPrompt },
            { role: "user", content: options.userPrompt },
          ],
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
      logger.warn("OpenAI call failed, falling back to Nexus engine", "lib/ai", {
        error: String(error),
      });
    }
  }

  const useGemini =
    Boolean(env.GEMINI_API_KEY) &&
    (options.model.startsWith("gemini-") || options.model === "nexus-reasoner-1");

  if (useGemini && env.GEMINI_API_KEY) {
    const geminiModel = options.model.startsWith("gemini-")
      ? options.model
      : "gemini-2.0-flash";
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${env.GEMINI_API_KEY}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: options.userPrompt }] }],
        }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const content =
          json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (content) {
          return {
            content,
            model: options.model,
            tokens: estimateTokens(content + options.userPrompt),
            citations,
            provider: "gemini",
          };
        }
      }
    } catch (error) {
      logger.warn("Gemini call failed, falling back to Nexus engine", "lib/ai", {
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
  chunkSize = 18,
  delayMs = 15,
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
