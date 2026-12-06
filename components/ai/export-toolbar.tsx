"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileCode2, FileDown, FileText, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { createDocumentAction } from "@/actions/document";
import { inferDocumentTitle } from "@/lib/document-utils";
import {
  downloadMarkdownFile,
  downloadRawOrCodeFile,
  exportReportAsPdf,
} from "@/lib/export-report";

interface ExportToolbarProps {
  title?: string;
  content: string;
  workspaceId?: string;
  subtitle?: string;
  showSaveToDocs?: boolean;
  compact?: boolean;
}

export function ExportToolbar({
  title,
  content,
  workspaceId,
  subtitle,
  showSaveToDocs = true,
  compact = false,
}: ExportToolbarProps) {
  const router = useRouter();
  const [savingDoc, setSavingDoc] = useState(false);

  const resolvedTitle = title?.trim() || inferDocumentTitle(content) || "Nexus AI Report";

  function handlePdf() {
    try {
      exportReportAsPdf(resolvedTitle, content, subtitle);
      toast.success("Print dialog opened — choose 'Save as PDF'");
    } catch {
      toast.error("Unable to open PDF print preview");
    }
  }

  async function handleSaveToDocs() {
    if (!workspaceId || savingDoc) return;
    setSavingDoc(true);
    try {
      const res = await createDocumentAction({
        workspaceId,
        title: resolvedTitle,
        content,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Could not save to Smart Docs");
        return;
      }
      toast.success(`Saved "${res.data.title}" to Smart Docs`);
      router.refresh();
    } catch {
      toast.error("Failed to save to Smart Docs");
    } finally {
      setSavingDoc(false);
    }
  }

  const btnClass = compact
    ? "text-muted-foreground hover:bg-accent hover:text-foreground inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition"
    : "border-border bg-secondary text-muted-foreground hover:bg-accent hover:text-foreground inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={handlePdf}
        title="Export formatted PDF report"
        className={btnClass}
      >
        <Printer className="h-3 w-3" />
        <span>PDF</span>
      </button>

      <button
        type="button"
        onClick={() => {
          downloadMarkdownFile(resolvedTitle, content);
          toast.success("Downloaded Markdown (.md)");
        }}
        title="Download Markdown (.md)"
        className={btnClass}
      >
        <FileDown className="h-3 w-3" />
        <span>.MD</span>
      </button>

      <button
        type="button"
        onClick={() => {
          downloadRawOrCodeFile(resolvedTitle, content);
          toast.success("Downloaded raw/code file");
        }}
        title="Download raw text or extracted code"
        className={btnClass}
      >
        <FileCode2 className="h-3 w-3" />
        <span>Raw</span>
      </button>

      {showSaveToDocs && workspaceId && (
        <button
          type="button"
          onClick={() => void handleSaveToDocs()}
          disabled={savingDoc}
          title="Save response directly to Smart Docs"
          className={btnClass}
        >
          {savingDoc ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <FileText className="h-3 w-3" />
          )}
          <span>Save to Docs</span>
        </button>
      )}
    </div>
  );
}
