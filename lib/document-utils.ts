const PLACEHOLDER_TITLE = "untitled document";
const PLACEHOLDER_CONTENT =
  "# New Document\n\nStart writing or use Smart AI actions above.";

/**
 * Infers a concise 3-6 word document title from Markdown/plain content
 * when the user has not explicitly customized the title.
 */
export function inferDocumentTitle(content: string): string | null {
  const trimmed = content.trim();
  if (!trimmed || trimmed === PLACEHOLDER_CONTENT.trim()) {
    return null;
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Strip markdown heading markers, list bullets, blockquotes, bold/code ticks
    const cleaned = line
      .replace(/^#{1,6}\s+/, "")
      .replace(/^[-*+]\s+/, "")
      .replace(/^\d+\.\s+/, "")
      .replace(/^>\s+/, "")
      .replace(/[*_`~]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .trim();

    if (!cleaned || cleaned.toLowerCase() === "new document") {
      continue;
    }

    const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 6);
    if (words.length === 0) continue;

    const candidate = words.join(" ").slice(0, 80).trim();
    if (candidate.length >= 2) {
      return candidate;
    }
  }

  return null;
}

export function shouldAutoInferTitle(
  currentTitle: string | undefined,
  content: string | undefined,
): boolean {
  if (!content) return false;
  const normalized = (currentTitle ?? "").trim().toLowerCase();
  return !normalized || normalized === PLACEHOLDER_TITLE;
}
