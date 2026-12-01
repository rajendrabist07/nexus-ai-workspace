import type { AiCitation, GeneratedSubtask } from "./types";

export function buildCopilotSystemPrompt(citations: AiCitation[]): string {
  if (citations.length === 0) {
    return (
      "You are Nexus Copilot, an expert AI systems architect and workspace assistant. " +
      "Provide concise, structured, actionable engineering and product guidance."
    );
  }

  const contextBlock = citations
    .map(
      (c, idx) =>
        `[${idx + 1}] (${c.type.toUpperCase()}) ${c.title}\n${c.excerpt}`,
    )
    .join("\n\n");

  return (
    "You are Nexus Copilot, a context-aware workspace AI. " +
    "Ground your answer in the referenced workspace records below and cite them using [1], [2], etc.\n\n" +
    `WORKSPACE CONTEXT:\n${contextBlock}`
  );
}

export function buildDocAssistPrompt(
  action:
    | "rewrite"
    | "summarize"
    | "translate_ne"
    | "translate_es"
    | "extract_tasks",
  text: string,
): { system: string; user: string } {
  const instructions: Record<typeof action, string> = {
    rewrite:
      "Rewrite the text to be clearer, more concise, and executive-ready while preserving technical meaning.",
    summarize:
      "Summarize the text into a sharp executive brief with 3-5 bulleted key takeaways.",
    translate_ne:
      "Translate the text accurately into natural, professional Nepali.",
    translate_es:
      "Translate the text accurately into natural, professional Spanish.",
    extract_tasks:
      "Extract all actionable tasks from the text as a clean prioritized checklist.",
  };

  return {
    system: `You are Nexus Smart Docs AI. ${instructions[action]}`,
    user: text,
  };
}

export function deterministicTaskBreakdown(goal: string): GeneratedSubtask[] {
  const cleanGoal = goal.trim();
  const slugWords = cleanGoal
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 2)
    .join(",");

  const baseTag = slugWords || "planning,execution";

  return [
    {
      title: `Define architecture & scope for: ${cleanGoal.slice(0, 56)}`,
      description: `Document technical requirements, acceptance criteria, and edge cases for "${cleanGoal}".`,
      priority: "HIGH",
      estimatedHours: 2,
      tags: `${baseTag},spec`,
    },
    {
      title: `Implement core backend & data validation`,
      description: `Build Zod schemas, service layer logic, and RBAC checks supporting "${cleanGoal}".`,
      priority: "URGENT",
      estimatedHours: 4,
      tags: `${baseTag},backend`,
    },
    {
      title: `Build interactive UI & optimistic state`,
      description: `Create responsive components with loading skeletons and error boundaries.`,
      priority: "MEDIUM",
      estimatedHours: 3.5,
      tags: `${baseTag},frontend`,
    },
    {
      title: `Write integration tests & verify edge cases`,
      description: `Verify authorization boundaries, validation errors, and end-to-end flow.`,
      priority: "HIGH",
      estimatedHours: 2,
      tags: `${baseTag},qa`,
    },
  ];
}
