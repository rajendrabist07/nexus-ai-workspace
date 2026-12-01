"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Globe,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createDocumentAction,
  deleteDocumentAction,
  updateDocumentAction,
} from "@/actions/document";
import { apiConfig } from "@/config/api";

interface DocItem {
  id: string;
  title: string;
  content: string;
  version: number;
  isPublic: boolean;
  publicSlug: string | null;
}

interface SmartDocsEditorProps {
  workspaceId: string;
  initialDocs: DocItem[];
}

export function SmartDocsEditor({
  workspaceId,
  initialDocs,
}: SmartDocsEditorProps) {
  const router = useRouter();
  const [docs, setDocs] = useState<DocItem[]>(initialDocs);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDocs[0]?.id ?? null,
  );

  const selected = docs.find((d) => d.id === selectedId) ?? null;

  const [title, setTitle] = useState(selected?.title ?? "");
  const [content, setContent] = useState(selected?.content ?? "");
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");

  function selectDoc(doc: DocItem) {
    setSelectedId(doc.id);
    setTitle(doc.title);
    setContent(doc.content);
    setAiResult("");
  }

  async function handleCreateDoc() {
    setSaving(true);
    try {
      const res = await createDocumentAction({
        workspaceId,
        title: "Untitled Document",
        content: "# New Document\n\nStart writing or use Smart AI actions above.",
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Could not create document");
        return;
      }
      const created = res.data as DocItem;
      setDocs((prev) => [created, ...prev]);
      selectDoc(created);
      toast.success("Document created");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await updateDocumentAction({
        id: selected.id,
        workspaceId,
        title,
        content,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Save failed");
        return;
      }
      const updated = res.data as DocItem;
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast.success(`Saved (v${updated.version})`);
      router.refresh();
    } finally {
      setSaving(false);
    }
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
      toast.success(updated.isPublic ? "Public link enabled" : "Made private");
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
      toast.success("Document deleted");
      router.refresh();
    }
  }

  async function runAiAction(
    action: "rewrite" | "summarize" | "translate_ne" | "extract_tasks",
  ) {
    if (!content.trim()) {
      toast.error("Write some text first");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch(apiConfig.endpoints.aiAssist, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, action, text: content }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { content: string };
      };
      if (!res.ok || !json.success) {
        toast.error(json.message ?? "AI assist failed");
        return;
      }
      setAiResult(json.data?.content ?? "");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <div className="bg-card border-border space-y-3 rounded-xl border p-4 lg:col-span-1">
        <button
          type="button"
          onClick={handleCreateDoc}
          disabled={saving}
          className="bg-primary text-primary-foreground flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          <span>New Smart Doc</span>
        </button>

        <div className="space-y-1">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className={`group flex items-center justify-between rounded-lg px-3 py-2 text-xs transition ${
                doc.id === selectedId
                  ? "bg-indigo-500/15 text-indigo-400"
                  : "hover:bg-accent text-muted-foreground hover:text-foreground"
              }`}
            >
              <button
                type="button"
                onClick={() => selectDoc(doc)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate font-medium">{doc.title}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(doc.id)}
                aria-label="Delete document"
                className="opacity-0 transition group-hover:opacity-100 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xl font-bold outline-none"
              />
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-mono text-xs">
                  v{selected.version}
                </span>
                <button
                  type="button"
                  onClick={handleTogglePublic}
                  className={`border-border inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    selected.isPublic ? "bg-emerald-500/15 text-emerald-400" : ""
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{selected.isPublic ? "Public" : "Private"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="border-border bg-secondary/40 flex flex-wrap items-center gap-2 rounded-lg border p-2">
              <span className="flex items-center gap-1 px-2 text-xs font-semibold text-indigo-400">
                <Sparkles className="h-3.5 w-3.5" />
                AI Assist:
              </span>
              {(
                [
                  ["rewrite", "Rewrite"],
                  ["summarize", "Summarize"],
                  ["extract_tasks", "Extract Tasks"],
                  ["translate_ne", "Translate (NE)"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => runAiAction(key)}
                  className="border-border bg-background hover:bg-accent rounded-md border px-2.5 py-1 text-xs font-medium transition"
                >
                  {label}
                </button>
              ))}
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={13}
              className="border-input bg-background focus:border-ring w-full rounded-xl border p-4 font-mono text-sm leading-relaxed outline-none"
              placeholder="Write Markdown notes, PRDs, or technical specs..."
            />

            {aiResult && (
              <div className="border-indigo-500/30 bg-indigo-500/10 rounded-xl border p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-400">
                    AI Output
                  </span>
                  <button
                    type="button"
                    onClick={() => setContent((prev) => `${prev}\n\n${aiResult}`)}
                    className="text-xs font-medium text-indigo-400 underline"
                  >
                    Append to document
                  </button>
                </div>
                <pre className="font-sans text-xs leading-relaxed whitespace-pre-wrap">
                  {aiResult}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
