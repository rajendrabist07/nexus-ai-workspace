"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Columns2,
  Eye,
  ExternalLink,
  FileText,
  Globe,
  History,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createDocumentAction,
  deleteDocumentAction,
  getDocumentArtifactsAction,
  getDocumentVersionsAction,
  restoreDocumentVersionAction,
  updateDocumentAction,
} from "@/actions/document";
import {
  commitOrchestratedTasksAction,
  previewGoalBreakdownAction,
} from "@/actions/task";
import { apiConfig } from "@/config/api";
import { computeLineDiff } from "@/lib/diff";
import { inferDocumentTitle, shouldAutoInferTitle } from "@/lib/document-utils";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import { ExportToolbar } from "@/components/ai/export-toolbar";

interface DocItem {
  id: string;
  title: string;
  content: string;
  version: number;
  isPublic: boolean;
  publicSlug: string | null;
}

interface DocVersionItem {
  id: string;
  version: number;
  title: string;
  content: string;
  createdAt: string | Date;
}

interface DocArtifactItem {
  id: string;
  kind: string;
  targetLanguage: string | null;
  content: string;
  model: string;
  createdAt: string | Date;
}

interface ExtractedDocTask {
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  effortHours: number;
  order: number;
  sourceExcerpt: string;
}

interface SmartDocsEditorProps {
  workspaceId: string;
  initialDocs: DocItem[];
  canEdit?: boolean;
}

const LANGUAGES = ["Spanish", "Nepali", "French", "German", "Japanese"] as const;

export function SmartDocsEditor({
  workspaceId,
  initialDocs,
  canEdit = true,
}: SmartDocsEditorProps) {
  const router = useRouter();
  const [docs, setDocs] = useState<DocItem[]>(initialDocs);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDocs[0]?.id ?? null,
  );

  const selected = docs.find((d) => d.id === selectedId) ?? null;

  const [title, setTitle] = useState(selected?.title ?? "");
  const [content, setContent] = useState(selected?.content ?? "");
  const [saveState, setSaveState] = useState<
    "saved" | "saving" | "unsaved" | "error"
  >("saved");
  const [viewMode, setViewMode] = useState<"edit" | "split" | "preview">("split");

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [aiEngineLabel, setAiEngineLabel] = useState("");
  const [targetLanguage, setTargetLanguage] = useState<string>("Spanish");

  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<DocVersionItem[]>([]);
  const [artifacts, setArtifacts] = useState<DocArtifactItem[]>([]);
  const [extractedTasks, setExtractedTasks] = useState<ExtractedDocTask[] | null>(
    null,
  );
  const [extractingTasks, setExtractingTasks] = useState(false);
  const [committingTasks, setCommittingTasks] = useState(false);
  const [showDocHint, setShowDocHint] = useState(false);
  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;
  const previewVersion =
    versions.find((v) => v.id === previewVersionId) ?? versions[0] ?? null;
  const diffLines = previewVersion
    ? computeLineDiff(previewVersion.content, content)
    : [];

  function selectDoc(doc: DocItem) {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setSelectedId(doc.id);
    setTitle(doc.title);
    setContent(doc.content);
    setSaveState("saved");
    setAiResult("");
    setHistoryOpen(false);
  }

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      try {
        const key = `nexus:hint:docs:${workspaceId}`;
        if (active && !window.localStorage.getItem(key)) {
          setShowDocHint(true);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  function dismissDocHint() {
    setShowDocHint(false);
    try {
      window.localStorage.setItem(`nexus:hint:docs:${workspaceId}`, "1");
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    void getDocumentArtifactsAction(workspaceId, selectedId).then((res) => {
      if (active && res.success && Array.isArray(res.data)) {
        setArtifacts(res.data as DocArtifactItem[]);
      }
    });
    return () => {
      active = false;
    };
  }, [workspaceId, selectedId]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!canEdit || !selected) return;
        if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        void persistChanges(selected.id, title, content).then(() => {
          toast.success("Document saved");
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, selected?.id, title, content]);

  async function persistChanges(docId: string, nextTitle: string, nextContent: string) {
    setSaveState("saving");
    const currentDoc = docs.find((d) => d.id === docId);
    const autoTitle = shouldAutoInferTitle(nextTitle, nextContent)
      ? inferDocumentTitle(nextContent)
      : null;
    const effectiveTitle = autoTitle ?? nextTitle;

    const res = await updateDocumentAction({
      id: docId,
      workspaceId,
      title: effectiveTitle,
      content: nextContent,
      expectedVersion: currentDoc?.version,
    });
    if (!res.success || !res.data) {
      setSaveState("error");
      toast.error(res.error ?? "Autosave failed");
      return;
    }
    const updated = res.data as DocItem;
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (updated.id === selectedId && updated.title !== title) {
      setTitle(updated.title);
    }
    setSaveState("saved");
    router.refresh();
  }

  function scheduleAutosave(docId: string, nextTitle: string, nextContent: string) {
    setSaveState("unsaved");
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void persistChanges(docId, nextTitle, nextContent);
    }, 1200);
  }

  async function handleCreateDoc() {
    setSaveState("saving");
    try {
      const res = await createDocumentAction({
        workspaceId,
        title: "Untitled Document",
        content: "# New Document\n\nStart writing or use Smart AI actions above.",
      });
      if (!res.success || !res.data) {
        setSaveState("error");
        toast.error(res.error ?? "Could not create document");
        return;
      }
      const created = res.data as DocItem;
      setDocs((prev) => [created, ...prev]);
      selectDoc(created);
      toast.success("Document created");
      router.refresh();
    } catch {
      setSaveState("error");
    }
  }

  async function handleSaveNow() {
    if (!selected) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    await persistChanges(selected.id, title, content);
    toast.success("Document saved");
  }

  async function handleTogglePublic() {
    if (!selected) return;
    const res = await updateDocumentAction({
      id: selected.id,
      workspaceId,
      isPublic: !selected.isPublic,
    });
    if (res.success && res.data) {
      const updated = res.data as DocItem;
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast.success(
        updated.isPublic ? "Public read-only link enabled" : "Document set to Private",
      );
    } else {
      toast.error(res.error ?? "Failed to update visibility");
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteDocumentAction(workspaceId, id);
    if (res.success) {
      const remaining = docs.filter((d) => d.id !== id);
      setDocs(remaining);
      if (remaining[0]) {
        selectDoc(remaining[0]);
      } else {
        setSelectedId(null);
        setTitle("");
        setContent("");
      }
      toast.success("Document moved to trash");
      router.refresh();
    } else {
      toast.error(res.error ?? "Delete failed");
    }
  }

  async function openVersionHistory() {
    if (!selected) return;
    setHistoryOpen(true);
    setLoadingVersions(true);
    try {
      const res = await getDocumentVersionsAction(workspaceId, selected.id);
      if (res.success && Array.isArray(res.data)) {
        setVersions(res.data as DocVersionItem[]);
      } else {
        toast.error(res.error ?? "Could not load version history");
      }
    } finally {
      setLoadingVersions(false);
    }
  }

  async function handleRestoreVersion(versionId: string) {
    if (!selected) return;
    setRestoringId(versionId);
    try {
      const res = await restoreDocumentVersionAction(
        workspaceId,
        selected.id,
        versionId,
      );
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Restore failed");
        return;
      }
      const restored = res.data as DocItem;
      setDocs((prev) => prev.map((d) => (d.id === restored.id ? restored : d)));
      setTitle(restored.title);
      setContent(restored.content);
      setSaveState("saved");
      setHistoryOpen(false);
      toast.success(`Restored as v${restored.version}`);
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  }

  function stopAiAction() {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiLoading(false);
  }

  async function runAiAction(
    action: "rewrite" | "summarize" | "translate" | "extract_tasks",
  ) {
    if (!content.trim()) {
      toast.error("Write some text first");
      return;
    }
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiLoading(true);
    setAiResult("");
    setAiEngineLabel("");
    try {
      const res = await fetch(apiConfig.endpoints.aiAssist, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          workspaceId,
          documentId: selected?.id,
          action,
          text: content,
          targetLanguage: action === "translate" ? targetLanguage : undefined,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        const retry = res.headers.get("Retry-After");
        toast.error(
          retry && res.status === 429
            ? `Rate limited. Retry in ${retry}s.`
            : (err.message ?? "AI assist failed"),
        );
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const evt = JSON.parse(trimmed) as {
              type: string;
              text?: string;
              engineLabel?: string;
              artifact?: DocArtifactItem | null;
              message?: string;
            };
            if (evt.type === "meta" && evt.engineLabel) {
              setAiEngineLabel(evt.engineLabel);
            } else if (evt.type === "token" && evt.text) {
              setAiResult((prev) => prev + evt.text);
            } else if (evt.type === "done") {
              if (evt.engineLabel) setAiEngineLabel(evt.engineLabel);
              if (evt.artifact) {
                const saved = evt.artifact;
                setArtifacts((prev) => [saved, ...prev]);
              }
            } else if (evt.type === "error") {
              toast.error(evt.message ?? "AI stream interrupted");
            }
          } catch {
            // ignore partial chunk
          }
        }
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error("AI assist failed");
      }
    } finally {
      aiAbortRef.current = null;
      setAiLoading(false);
    }
  }

  async function handleExtractTasksToBoard() {
    if (!selected || !content.trim()) return;
    setExtractingTasks(true);
    try {
      const res = await previewGoalBreakdownAction({
        workspaceId,
        goal: `Extract tasks from "${title}":\n${content.slice(0, 800)}`,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Task extraction failed");
        return;
      }
      const data = res.data as {
        tasks: Array<{
          title: string;
          description: string;
          priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
          effortHours: number;
          order: number;
        }>;
      };
      const excerpt = content.trim().slice(0, 180);
      setExtractedTasks(
        data.tasks.map((t) => ({ ...t, sourceExcerpt: excerpt })),
      );
    } finally {
      setExtractingTasks(false);
    }
  }

  async function handleConfirmExtractedTasks() {
    if (!selected || !extractedTasks || extractedTasks.length === 0) return;
    setCommittingTasks(true);
    try {
      const res = await commitOrchestratedTasksAction({
        workspaceId,
        sourceDocId: selected.id,
        goal: `Extracted from ${title}`,
        tasks: extractedTasks,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to create tasks");
        return;
      }
      const created = Array.isArray(res.data) ? res.data : [];
      setExtractedTasks(null);
      if (created.length === 0) {
        toast.info("All proposed tasks already exist for this document.");
      } else {
        toast.success(`Added ${created.length} task(s) to Task Board`);
      }
    } finally {
      setCommittingTasks(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <div className="bg-card border-border space-y-3 rounded-xl border p-4 lg:col-span-1">
        <button
          type="button"
          onClick={handleCreateDoc}
          disabled={!canEdit || saveState === "saving"}
          className="bg-brand text-brand-foreground flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>New Smart Doc</span>
        </button>

        <div className="space-y-1">
          {docs.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-xs">
              No documents yet.
            </p>
          ) : (
            docs.map((doc) => (
              <div
                key={doc.id}
                className={`group flex items-center justify-between rounded-lg px-3 py-2 text-xs transition ${
                  doc.id === selectedId
                    ? "bg-secondary text-brand border-border border"
                    : "hover:bg-accent text-muted-foreground hover:text-foreground"
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectDoc(doc)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  {doc.isPublic ? (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate font-medium">{doc.title}</span>
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(doc.id)}
                    aria-label={`Delete ${doc.title}`}
                    className="opacity-70 transition group-hover:opacity-100 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-card border-border flex flex-col rounded-xl border p-6 lg:col-span-3">
        {!selected ? (
          <div className="py-16 text-center">
            <FileText className="text-muted-foreground mx-auto h-10 w-10" />
            <p className="mt-3 text-sm font-medium">No document selected</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Create a new Smart Doc to start drafting with inline AI tools.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {showDocHint && (
              <div className="border-brand/40 bg-secondary/50 flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs">
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Tip:</strong> Press{" "}
                  <kbd className="border-border bg-background rounded border px-1 py-0.5 font-mono text-[10px]">
                    ⌘/Ctrl+S
                  </kbd>{" "}
                  to save immediately, use <strong className="text-foreground">Summarize</strong> to persist reusable artifacts, or click{" "}
                  <strong className="text-brand">Extract tasks</strong> to send action items to your Kanban board.
                </p>
                <button
                  type="button"
                  onClick={dismissDocHint}
                  aria-label="Dismiss tip"
                  className="text-muted-foreground hover:text-foreground shrink-0 p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                value={title}
                readOnly={!canEdit}
                onChange={(e) => {
                  if (!canEdit) return;
                  const next = e.target.value;
                  setTitle(next);
                  scheduleAutosave(selected.id, next, content);
                }}
                aria-label="Document title"
                className="min-w-0 flex-1 bg-transparent text-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded"
              />
              <div className="flex flex-wrap items-center gap-2">
                {!canEdit && (
                  <span className="border-border bg-secondary text-muted-foreground rounded-md border px-2 py-0.5 font-mono text-[11px]">
                    Read-only
                  </span>
                )}
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                  {wordCount} words • {charCount} chars
                </span>
                <span className="text-muted-foreground font-mono text-xs">
                  {saveState === "saving" && "Saving..."}
                  {saveState === "saved" && (
                    <span className="text-success inline-flex items-center gap-1">
                      <Check className="h-3 w-3" /> Saved (v{selected.version})
                    </span>
                  )}
                  {saveState === "unsaved" && "Unsaved changes"}
                  {saveState === "error" && (
                    <span className="text-destructive">Save error</span>
                  )}
                </span>

                <button
                  type="button"
                  onClick={() => void openVersionHistory()}
                  className="border-border hover:bg-accent inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
                >
                  <History className="h-3.5 w-3.5" />
                  <span>History</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleTogglePublic()}
                  className={`border-border inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    selected.isPublic
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "hover:bg-accent"
                  }`}
                >
                  {selected.isPublic ? (
                    <Globe className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>{selected.isPublic ? "Public" : "Private"}</span>
                </button>

                {selected.isPublic && selected.publicSlug && (
                  <Link
                    href={`/docs/${selected.publicSlug}`}
                    target="_blank"
                    className="border-border hover:bg-accent inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium text-emerald-400"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View Link</span>
                  </Link>
                )}

                <ExportToolbar
                  compact
                  title={title}
                  content={content}
                  showSaveToDocs={false}
                  subtitle="Nexus Smart Docs — Exported Document"
                />

                <button
                  type="button"
                  onClick={() => void handleSaveNow()}
                  disabled={!canEdit || saveState === "saving"}
                  title="Save (Cmd/Ctrl+S)"
                  className="bg-brand text-brand-foreground inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
                >
                  {saveState === "saving" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="border-border bg-secondary/40 flex flex-wrap items-center gap-2 rounded-lg border p-2">
                <span className="text-brand flex items-center gap-1 px-2 text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Assist:
                </span>
                {(
                  [
                    ["rewrite", "Rewrite"],
                    ["summarize", "Summarize"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runAiAction(key)}
                    className="border-border bg-background hover:bg-accent rounded-md border px-2.5 py-1 text-xs font-medium transition"
                  >
                    {label}
                  </button>
                ))}
                {aiLoading && (
                  <button
                    type="button"
                    onClick={stopAiAction}
                    className="bg-destructive text-destructive-foreground rounded-md px-2.5 py-1 text-xs font-semibold"
                  >
                    Stop
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    disabled={extractingTasks || !content.trim()}
                    onClick={() => void handleExtractTasksToBoard()}
                    className="border-brand/50 bg-background text-brand hover:bg-accent rounded-md border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50"
                  >
                    {extractingTasks ? "Extracting..." : "Extract tasks"}
                  </button>
                )}
                <div className="flex items-center gap-1">
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    aria-label="Target translation language"
                    className="border-border bg-background rounded-md border px-2 py-1 text-xs outline-none"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void runAiAction("translate")}
                    className="border-border bg-background hover:bg-accent rounded-md border px-2.5 py-1 text-xs font-medium transition"
                  >
                    Translate
                  </button>
                </div>
              </div>

              <div className="border-border bg-secondary/40 inline-flex rounded-lg border p-1">
                {(
                  [
                    ["edit", "Edit", Pencil],
                    ["split", "Split", Columns2],
                    ["preview", "Preview", Eye],
                  ] as const
                ).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === mode
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {historyOpen && (
              <div className="border-border bg-secondary/30 space-y-3 rounded-xl border p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase">
                    Version History
                  </h3>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close history"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {loadingVersions ? (
                  <div className="flex items-center gap-2 text-xs">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Loading snapshots...</span>
                  </div>
                ) : versions.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    No previous snapshots recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="max-h-44 space-y-2 overflow-y-auto">
                      {versions.map((v) => (
                        <div
                          key={v.id}
                          className={`bg-background flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                            previewVersion?.id === v.id
                              ? "border-brand"
                              : "border-border"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewVersionId(v.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="font-semibold">
                              v{v.version} — {v.title}
                            </p>
                            <p className="text-muted-foreground truncate text-[11px]">
                              {v.content.slice(0, 100)}
                            </p>
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              disabled={restoringId === v.id}
                              onClick={() => void handleRestoreVersion(v.id)}
                              className="border-border hover:bg-accent inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>
                                {restoringId === v.id ? "Restoring..." : "Restore (new v)"}
                              </span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {previewVersion && (
                      <div className="border-border bg-background rounded-lg border p-3">
                        <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
                          <span className="text-muted-foreground">
                            Diff: v{previewVersion.version} -&gt; Current
                          </span>
                          <span className="text-muted-foreground">
                            Restoring creates a new version
                          </span>
                        </div>
                        <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto font-mono text-[11px] md:grid-cols-2">
                          <div className="border-border bg-secondary/40 rounded border p-2">
                            <p className="text-muted-foreground mb-1 text-[10px] font-semibold uppercase">
                              Snapshot v{previewVersion.version}
                            </p>
                            {diffLines
                              .filter((l) => l.type !== "added")
                              .map((l, idx) => (
                                <div
                                  key={`old-${idx}`}
                                  className={
                                    l.type === "removed"
                                      ? "bg-destructive/15 text-destructive px-1"
                                      : "text-muted-foreground px-1"
                                  }
                                >
                                  {l.type === "removed" ? "- " : "  "}
                                  {l.text || " "}
                                </div>
                              ))}
                          </div>
                          <div className="border-border bg-secondary/40 rounded border p-2">
                            <p className="text-muted-foreground mb-1 text-[10px] font-semibold uppercase">
                              Current Draft
                            </p>
                            {diffLines
                              .filter((l) => l.type !== "removed")
                              .map((l, idx) => (
                                <div
                                  key={`new-${idx}`}
                                  className={
                                    l.type === "added"
                                      ? "bg-success/15 text-success px-1"
                                      : "text-foreground px-1"
                                  }
                                >
                                  {l.type === "added" ? "+ " : "  "}
                                  {l.text || " "}
                                </div>
                              ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div
              className={
                viewMode === "split"
                  ? "grid grid-cols-1 gap-4 md:grid-cols-2"
                  : "block"
              }
            >
              {viewMode !== "preview" && (
                <textarea
                  value={content}
                  readOnly={!canEdit}
                  onChange={(e) => {
                    if (!canEdit) return;
                    const next = e.target.value;
                    setContent(next);
                    scheduleAutosave(selected.id, title, next);
                  }}
                  rows={14}
                  aria-label="Markdown editor"
                  className="border-input bg-background focus-visible:border-ring w-full rounded-xl border p-4 font-mono text-sm leading-relaxed outline-none"
                  placeholder="Write Markdown notes, PRDs, or technical specs..."
                />
              )}

              {viewMode !== "edit" && (
                <div className="border-border bg-secondary/20 min-h-[320px] overflow-y-auto rounded-xl border p-4">
                  <MarkdownRenderer content={content || "_Nothing to preview yet._"} />
                </div>
              )}
            </div>

            {extractedTasks && extractedTasks.length > 0 && (
              <div className="border-brand/50 bg-secondary/40 space-y-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">
                      Review Extracted Tasks ({extractedTasks.length})
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      Edit titles or remove items before adding to Task Board. Duplicates for this doc are skipped automatically.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExtractedTasks(null)}
                      className="border-border hover:bg-accent rounded-md border px-2.5 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={committingTasks}
                      onClick={() => void handleConfirmExtractedTasks()}
                      className="bg-brand text-brand-foreground rounded-md px-3 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      {committingTasks ? "Saving..." : "Confirm & Add to Board"}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {extractedTasks.map((task, idx) => (
                    <div
                      key={`${task.order}-${idx}`}
                      className="border-border bg-background flex items-center gap-2 rounded-lg border p-2 text-xs"
                    >
                      <input
                        value={task.title}
                        onChange={(e) =>
                          setExtractedTasks((prev) =>
                            prev
                              ? prev.map((t, i) =>
                                  i === idx ? { ...t, title: e.target.value } : t,
                                )
                              : prev,
                          )
                        }
                        aria-label={`Extracted task ${idx + 1} title`}
                        className="min-w-0 flex-1 bg-transparent font-medium outline-none"
                      />
                      <span className="border-border bg-secondary rounded border px-1.5 py-0.5 font-mono text-[10px]">
                        {task.priority}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExtractedTasks((prev) =>
                            prev ? prev.filter((_, i) => i !== idx) : prev,
                          )
                        }
                        aria-label={`Remove task ${task.title}`}
                        className="text-muted-foreground hover:text-destructive p-1"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aiResult && (
              <div className="border-brand/40 bg-secondary/40 rounded-xl border p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-brand text-xs font-semibold">
                      AI Output
                    </span>
                    {aiEngineLabel && (
                      <span className="text-muted-foreground font-mono text-[10px]">
                        ({aiEngineLabel})
                      </span>
                    )}
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = `${content}\n\n${aiResult}`;
                        setContent(next);
                        scheduleAutosave(selected.id, title, next);
                      }}
                      className="text-brand text-xs font-medium underline"
                    >
                      Append to document
                    </button>
                  )}
                </div>
                <MarkdownRenderer content={aiResult} />
              </div>
            )}

            {artifacts.length > 0 && (
              <div className="border-border space-y-2 border-t pt-4">
                <p className="text-muted-foreground text-xs font-semibold uppercase">
                  Saved AI Artifacts ({artifacts.length})
                </p>
                <div className="space-y-2">
                  {artifacts.map((art) => (
                    <details
                      key={art.id}
                      className="border-border bg-secondary/30 rounded-lg border px-3 py-2 text-xs"
                    >
                      <summary className="flex cursor-pointer items-center justify-between font-medium">
                        <span>
                          {art.kind}
                          {art.targetLanguage ? ` (${art.targetLanguage})` : ""}
                        </span>
                        <span className="text-muted-foreground font-mono text-[10px]">
                          {art.model}
                        </span>
                      </summary>
                      <div className="border-border/60 mt-2 border-t pt-2">
                        <MarkdownRenderer content={art.content} />
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
