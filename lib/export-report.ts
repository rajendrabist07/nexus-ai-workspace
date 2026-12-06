import { inferDocumentTitle } from "@/lib/document-utils";

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || "nexus-report";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineMarkdown(escapedLine: string): string {
  return escapedLine
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

/**
 * Converts Markdown content into a self-contained, print-ready HTML document
 * suitable for browser Save-as-PDF export.
 */
export function markdownToPrintableHtml(
  title: string,
  markdown: string,
  subtitle = "Nexus AI Workspace — Deliverable Report",
): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const htmlParts: string[] = [];
  let inCodeBlock = false;
  let codeLang = "";
  let codeLines: string[] = [];
  let inList = false;
  let listTag: "ul" | "ol" = "ul";
  let tableRows: string[][] = [];

  const flushList = () => {
    if (inList) {
      htmlParts.push(`</${listTag}>`);
      inList = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const [header, ...rest] = tableRows;
    const bodyRows = rest.filter(
      (row) => !row.every((cell) => /^:?-{2,}:?$/.test(cell.trim())),
    );
    htmlParts.push("<table><thead><tr>");
    for (const cell of header) {
      htmlParts.push(`<th>${formatInlineMarkdown(escapeHtml(cell.trim()))}</th>`);
    }
    htmlParts.push("</tr></thead><tbody>");
    for (const row of bodyRows) {
      htmlParts.push("<tr>");
      for (const cell of row) {
        htmlParts.push(`<td>${formatInlineMarkdown(escapeHtml(cell.trim()))}</td>`);
      }
      htmlParts.push("</tr>");
    }
    htmlParts.push("</tbody></table>");
    tableRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("```")) {
      flushList();
      flushTable();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim();
        codeLines = [];
      } else {
        const langBadge = codeLang
          ? `<div class="code-lang">${escapeHtml(codeLang)}</div>`
          : "";
        htmlParts.push(
          `<div class="code-wrap">${langBadge}<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre></div>`,
        );
        inCodeBlock = false;
        codeLang = "";
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushList();
      const cells = trimmed.slice(1, -1).split("|");
      tableRows.push(cells);
      continue;
    } else {
      flushTable();
    }

    if (!trimmed) {
      flushList();
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      htmlParts.push(
        `<h${level}>${formatInlineMarkdown(escapeHtml(headingMatch[2]))}</h${level}>`,
      );
      continue;
    }

    if (trimmed.startsWith("> ")) {
      flushList();
      htmlParts.push(
        `<blockquote>${formatInlineMarkdown(escapeHtml(trimmed.slice(2)))}</blockquote>`,
      );
      continue;
    }

    const ulMatch = /^[-*+]\s+(.+)$/.exec(trimmed);
    if (ulMatch) {
      if (!inList || listTag !== "ul") {
        flushList();
        listTag = "ul";
        inList = true;
        htmlParts.push("<ul>");
      }
      htmlParts.push(`<li>${formatInlineMarkdown(escapeHtml(ulMatch[1]))}</li>`);
      continue;
    }

    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (olMatch) {
      if (!inList || listTag !== "ol") {
        flushList();
        listTag = "ol";
        inList = true;
        htmlParts.push("<ol>");
      }
      htmlParts.push(`<li>${formatInlineMarkdown(escapeHtml(olMatch[1]))}</li>`);
      continue;
    }

    flushList();
    htmlParts.push(`<p>${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
  }

  flushList();
  flushTable();
  if (inCodeBlock && codeLines.length > 0) {
    htmlParts.push(
      `<div class="code-wrap"><pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre></div>`,
    );
  }

  const generatedAt = new Date().toLocaleString();
  const safeTitle = escapeHtml(title);
  const safeSubtitle = escapeHtml(subtitle);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { margin: 18mm 16mm; size: A4; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      line-height: 1.55;
      font-size: 11pt;
      margin: 0;
      padding: 0;
    }
    header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    .brand {
      font-size: 9pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #4f46e5;
    }
    header h1 {
      font-size: 18pt;
      margin: 4px 0 4px;
      color: #0f172a;
    }
    .meta {
      font-size: 8.5pt;
      color: #6b7280;
    }
    h1, h2, h3, h4 {
      color: #0f172a;
      margin: 16px 0 6px;
      page-break-after: avoid;
    }
    h2 { font-size: 13.5pt; border-bottom: 1px solid #e5e7eb; padding-bottom: 3px; }
    h3 { font-size: 11.5pt; }
    p { margin: 6px 0 10px; }
    ul, ol { margin: 6px 0 12px 20px; padding: 0; }
    li { margin-bottom: 4px; }
    blockquote {
      margin: 10px 0;
      padding: 8px 12px;
      border-left: 3px solid #4f46e5;
      background: #f8fafc;
      color: #334155;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 9.5pt;
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 3px;
    }
    .code-wrap {
      margin: 10px 0 14px;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      background: #0f172a;
      color: #f8fafc;
      break-inside: avoid;
      overflow: hidden;
    }
    .code-lang {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8pt;
      text-transform: uppercase;
      padding: 4px 10px;
      background: #1e293b;
      color: #94a3b8;
      border-bottom: 1px solid #334155;
    }
    pre {
      margin: 0;
      padding: 10px 12px;
      white-space: pre-wrap;
      word-break: break-word;
    }
    pre code {
      background: transparent;
      color: inherit;
      padding: 0;
      font-size: 9pt;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 9.5pt;
      break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
    }
    th { background: #f1f5f9; font-weight: 600; }
  </style>
</head>
<body>
  <header>
    <div class="brand">${safeSubtitle}</div>
    <h1>${safeTitle}</h1>
    <div class="meta">Generated ${escapeHtml(generatedAt)}</div>
  </header>
  <main>${htmlParts.join("\n")}</main>
</body>
</html>`;
}

function triggerBlobDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadMarkdownFile(title: string, content: string) {
  const base = sanitizeFilename(title || inferDocumentTitle(content) || "nexus-report");
  triggerBlobDownload(`${base}.md`, content, "text/markdown;charset=utf-8");
}

const CODE_LANG_TO_EXT: Record<string, string> = {
  ts: "ts",
  typescript: "ts",
  tsx: "tsx",
  js: "js",
  javascript: "js",
  jsx: "jsx",
  py: "py",
  python: "py",
  sql: "sql",
  json: "json",
  html: "html",
  css: "css",
  go: "go",
  rs: "rs",
  rust: "rs",
  java: "java",
  cpp: "cpp",
  sh: "sh",
  bash: "sh",
};

export function extractPrimaryCodeOrRaw(content: string): {
  text: string;
  extension: string;
} {
  const match = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/.exec(content);
  if (match && match[2].trim().length > 0 && match[2].length > content.length * 0.45) {
    const lang = match[1].trim().toLowerCase();
    return {
      text: match[2],
      extension: CODE_LANG_TO_EXT[lang] ?? "txt",
    };
  }
  return { text: content, extension: "txt" };
}

export function downloadRawOrCodeFile(title: string, content: string) {
  const base = sanitizeFilename(title || inferDocumentTitle(content) || "nexus-output");
  const { text, extension } = extractPrimaryCodeOrRaw(content);
  triggerBlobDownload(`${base}.${extension}`, text, "text/plain;charset=utf-8");
}

export function exportReportAsPdf(
  title: string,
  content: string,
  subtitle?: string,
) {
  const effectiveTitle = title || inferDocumentTitle(content) || "Nexus AI Report";
  const html = markdownToPrintableHtml(effectiveTitle, content, subtitle);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    throw new Error("Print frame unavailable");
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  }, 150);
}
