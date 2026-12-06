export type CopilotIntent = "deliverable" | "conversational";

const DELIVERABLE_TRIGGER_RE =
  /\b(summarize|summary|brief|report|audit|review|spec|specification|prd|refactor|diff|checklist|architecture|export|pdf|roadmap|execution plan|plan|breakdown|draft|document)\b/i;

/**
 * Classifies whether the user prompt asks for a structured deliverable
 * or a lightweight conversational Q&A turn.
 */
export function classifyCopilotIntent(userPrompt: string): CopilotIntent {
  const trimmed = userPrompt.trim();
  if (!trimmed) return "conversational";
  return DELIVERABLE_TRIGGER_RE.test(trimmed) ? "deliverable" : "conversational";
}

function hasCodeBlockExceedingLines(content: string, minLines: number): boolean {
  const fenceRegex = /```[^\n]*\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(content)) !== null) {
    const body = match[1] ?? "";
    const lineCount = body.split("\n").length;
    if (lineCount > minLines) return true;
  }
  return false;
}

/**
 * Determines whether the Export / Deliverable Artifact toolbar should be rendered
 * on an assistant response, suppressing UI clutter on casual Q&A turns.
 */
export function shouldRenderArtifactToolbar(
  userPrompt: string | undefined,
  assistantContent: string,
): boolean {
  const trimmed = assistantContent.trim();
  if (!trimmed) return false;

  if (userPrompt && classifyCopilotIntent(userPrompt) === "deliverable") {
    return true;
  }

  if (hasCodeBlockExceedingLines(trimmed, 30)) {
    return true;
  }

  const headingMatches = trimmed.match(/^#{1,3}\s+/gm) ?? [];
  const hasMultiSectionHierarchy = headingMatches.length >= 2;
  const hasTable = /^\|.+\|$/m.test(trimmed);

  return trimmed.length >= 420 && (hasMultiSectionHierarchy || hasTable);
}
