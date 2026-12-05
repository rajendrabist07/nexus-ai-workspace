"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeUrl(href)) {
        return (
          <a
            key={idx}
            href={href}
            target={href.startsWith("/") ? undefined : "_blank"}
            rel={href.startsWith("/") ? undefined : "noopener noreferrer nofollow"}
            className="text-brand underline underline-offset-2"
          >
            {label}
          </a>
        );
      }
      return <span key={idx}>{label}</span>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="text-foreground font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="bg-background/80 border-border text-brand rounded border px-1.5 py-0.5 font-mono text-[12px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="border-border bg-zinc-950 my-3 overflow-hidden rounded-xl border text-zinc-100">
      <div className="border-border flex items-center justify-between border-b bg-zinc-900/80 px-3.5 py-2 text-[11px] text-zinc-400">
        <span className="font-mono uppercase">{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="hover:text-white inline-flex items-center gap-1 transition"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  if (!content) {
    return (
      <div className="flex items-center gap-1.5 py-1">
        <span className="bg-brand h-2 w-2 animate-bounce rounded-full" />
        <span className="bg-brand h-2 w-2 animate-bounce rounded-full [animation-delay:120ms]" />
        <span className="bg-brand h-2 w-2 animate-bounce rounded-full [animation-delay:240ms]" />
      </div>
    );
  }

  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith("```") && segment.endsWith("```")) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : "";
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={segIdx} lang={lang} code={code} />;
        }

        const lines = segment.split("\n");
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-1" />;

              if (trimmed.startsWith("### ")) {
                return (
                  <h3
                    key={lineIdx}
                    className="text-foreground pt-2 text-sm font-bold tracking-tight"
                  >
                    {renderInline(trimmed.slice(4))}
                  </h3>
                );
              }
              if (trimmed.startsWith("## ")) {
                return (
                  <h2
                    key={lineIdx}
                    className="text-foreground pt-2 text-base font-bold tracking-tight"
                  >
                    {renderInline(trimmed.slice(3))}
                  </h2>
                );
              }
              if (trimmed.startsWith("# ")) {
                return (
                  <h1
                    key={lineIdx}
                    className="text-foreground pt-2 text-lg font-bold tracking-tight"
                  >
                    {renderInline(trimmed.slice(2))}
                  </h1>
                );
              }
              if (trimmed.startsWith("> ")) {
                return (
                  <blockquote
                    key={lineIdx}
                    className="border-brand/60 text-muted-foreground border-l-2 pl-3 italic"
                  >
                    {renderInline(trimmed.slice(2))}
                  </blockquote>
                );
              }
              if (/^[-*]\s+/.test(trimmed)) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="bg-brand mt-2 h-1.5 w-1.5 shrink-0 rounded-full" />
                    <span>{renderInline(trimmed.replace(/^[-*]\s+/, ""))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(trimmed)) {
                const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
                if (match) {
                  return (
                    <div key={lineIdx} className="flex items-start gap-2 pl-1">
                      <span className="text-brand font-mono text-xs font-semibold">
                        {match[1]}
                      </span>
                      <span>{renderInline(match[2])}</span>
                    </div>
                  );
                }
              }

              return <p key={lineIdx}>{renderInline(trimmed)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
