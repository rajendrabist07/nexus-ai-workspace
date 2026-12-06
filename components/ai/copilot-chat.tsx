"use client";

import {
  ChangeEvent,
  ClipboardEvent,
  DragEvent,
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Bot,
  Check,
  CheckSquare,
  Copy,
  FileCode2,
  FileText,
  History,
  ImageIcon,
  Loader2,
  Paperclip,
  PanelLeftOpen,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiConfig } from "@/config/api";
import {
  MAX_ATTACHMENTS,
  SUPPORTED_ACCEPT_ATTR,
  type AiAttachmentInput,
} from "@/lib/validations/ai";
import { parseUploadedFileAsChunks } from "@/lib/file-parser";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import { ExportToolbar } from "@/components/ai/export-toolbar";
import { shouldRenderArtifactToolbar } from "@/lib/ai/intent";

interface ContextItem {
  type: "doc" | "task";
  id: string;
  title: string;
  excerpt?: string;
  snippetRange?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: string;
  engineLabel?: string;
  tokens?: number;
  citations?: ContextItem[];
}

interface ThreadSummary {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
}

interface CopilotChatProps {
  workspaceId: string;
  docs: Array<{ id: string; title: string }>;
  tasks: Array<{ id: string; title: string }>;
}

const STARTER_PROMPTS = [
  "Summarize my attached @doc into an executive PDF-ready brief",
  "Run a severity-ranked Code Review & Security Audit on attached files",
  "Extract text & solve step-by-step from an uploaded image or screenshot",
  "Audit our current tasks and create a sprint execution plan",
];

export function CopilotChat({
  workspaceId,
  docs: initialDocs,
  tasks: initialTasks,
}: CopilotChatProps) {
  const [docs, setDocs] = useState(initialDocs);
  const [tasks, setTasks] = useState(initialTasks);
  const [prevInitialDocs, setPrevInitialDocs] = useState(initialDocs);
  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  if (initialDocs !== prevInitialDocs) {
    setPrevInitialDocs(initialDocs);
    setDocs(initialDocs);
  }
  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }
  const [model, setModel] = useState<string>(apiConfig.ai.defaultModel);
  const [input, setInput] = useState("");
  const [mentions, setMentions] = useState<ContextItem[]>([]);
  const [attachments, setAttachments] = useState<AiAttachmentInput[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [contextDrawerOpen, setContextDrawerOpen] = useState(false);
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [archivedIds, setArchivedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(
        `nexus:archived-threads:${workspaceId}`,
      );
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [showArchived, setShowArchived] = useState(false);

  function toggleArchiveThread(id: string) {
    setArchivedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        window.localStorage.setItem(
          `nexus:archived-threads:${workspaceId}`,
          JSON.stringify(next),
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }
  const [isDragging, setIsDragging] = useState(false);
  const [attachingFiles, setAttachingFiles] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    fileName: string;
    percent: number;
    stage: string;
  } | null>(null);

  // Inline @mention popover state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isNearBottomRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const idCounterRef = useRef(0);

  const mentionCandidates = useMemo<ContextItem[]>(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    const all: ContextItem[] = [
      ...docs.map((d) => ({ type: "doc" as const, id: d.id, title: d.title })),
      ...tasks.map((t) => ({ type: "task" as const, id: t.id, title: t.title })),
    ];
    return all
      .filter((item) => item.title.toLowerCase().includes(q))
      .slice(0, 8);
  }, [mentionQuery, docs, tasks]);

  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/ai/threads?workspaceId=${encodeURIComponent(workspaceId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const json = (await res.json()) as {
        success?: boolean;
        data?: ThreadSummary[];
      };
      if (json.success && Array.isArray(json.data)) {
        setThreads(json.data);
      }
    } catch {
      // Non-blocking thread list fetch
    }
  }, [workspaceId]);

  useEffect(() => {
    let active = true;
    const refreshContext = () => {
      fetch(`/api/ai/context?workspaceId=${encodeURIComponent(workspaceId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            json: {
              success?: boolean;
              data?: {
                docs: Array<{ id: string; title: string }>;
                tasks: Array<{ id: string; title: string }>;
              };
            } | null,
          ) => {
            if (active && json?.success && json.data) {
              setDocs(json.data.docs);
              setTasks(json.data.tasks);
            }
          },
        )
        .catch(() => {
          // Non-blocking context sync
        });
    };

    refreshContext();
    window.addEventListener("focus", refreshContext);

    fetch(`/api/ai/threads?workspaceId=${encodeURIComponent(workspaceId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { success?: boolean; data?: ThreadSummary[] } | null) => {
        if (active && json?.success && Array.isArray(json.data)) {
          setThreads(json.data);
          try {
            const savedId = window.sessionStorage.getItem(
              `nexus:active-thread:${workspaceId}`,
            );
            if (savedId && json.data.some((t) => t.id === savedId)) {
              void selectThread(savedId);
            }
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {
        // Non-blocking thread list fetch
      });
    return () => {
      active = false;
      window.removeEventListener("focus", refreshContext);
      abortControllerRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !isNearBottomRef.current) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: streaming ? "auto" : "smooth",
    });
  }, [messages, streaming]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 80;
  }

  function addMention(item: ContextItem) {
    if (!mentions.some((m) => m.id === item.id && m.type === item.type)) {
      setMentions((prev) => [...prev, item]);
    }
  }

  function removeMention(id: string) {
    setMentions((prev) => prev.filter((m) => m.id !== id));
  }

  function removeAttachment(name: string) {
    setAttachments((prev) => prev.filter((a) => a.name !== name));
  }

  function handleInputChange(value: string) {
    setInput(value);
    const match = value.match(/(?:^|\s)@([^\s@]*)$/);
    if (match) {
      setMentionQuery(match[1] ?? "");
      setActiveMentionIndex(0);
    } else {
      setMentionQuery(null);
    }
  }

  function selectInlineMention(item: ContextItem) {
    addMention(item);
    setInput((prev) => prev.replace(/(?:^|\s)@([^\s@]*)$/, (m) => (m.startsWith(" ") ? " " : "")));
    setMentionQuery(null);
    inputRef.current?.focus();
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (mentionQuery === null || mentionCandidates.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveMentionIndex((i) => (i + 1) % mentionCandidates.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveMentionIndex((i) =>
        i === 0 ? mentionCandidates.length - 1 : i - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = mentionCandidates[activeMentionIndex];
      if (chosen) selectInlineMention(chosen);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setMentionQuery(null);
    }
  }

  async function processFiles(files: File[]) {
    if (files.length === 0) return;

    const remainingSlots = MAX_ATTACHMENTS - attachments.length;
    if (remainingSlots <= 0) {
      toast.error(`Maximum ${MAX_ATTACHMENTS} attachments allowed per message.`);
      return;
    }

    setAttachingFiles(true);
    try {
      let slotsLeft = remainingSlots;
      for (const file of files) {
        if (slotsLeft <= 0) {
          toast.error(`Maximum ${MAX_ATTACHMENTS} attachment slots reached.`);
          break;
        }
        try {
          let parsedChunks: AiAttachmentInput[];
          try {
            parsedChunks = await parseUploadedFileAsChunks(
              file,
              slotsLeft,
              (progress) => {
                setUploadProgress({
                  fileName: file.name,
                  percent: progress.percent,
                  stage: progress.stage,
                });
              },
            );
          } catch (clientErr) {
            const isDoc = /\.(pdf|docx)$/i.test(file.name);
            if (!isDoc) throw clientErr;

            setUploadProgress({
              fileName: file.name,
              percent: 55,
              stage: "Retrying via server ingestion pipeline...",
            });
            let serverChunks: AiAttachmentInput[] | null = null;
            let lastServerErr = clientErr;
            for (let attempt = 0; attempt < 2; attempt += 1) {
              try {
                const form = new FormData();
                form.append("file", file);
                const res = await fetch("/api/ai/ingest", {
                  method: "POST",
                  body: form,
                });
                const json = (await res.json()) as {
                  success?: boolean;
                  message?: string;
                  attachments?: AiAttachmentInput[];
                };
                if (res.ok && json.success && Array.isArray(json.attachments)) {
                  serverChunks = json.attachments.slice(0, slotsLeft);
                  break;
                }
                lastServerErr = new Error(json.message ?? "Server ingestion failed");
                if (res.status < 500) break;
              } catch (netErr) {
                lastServerErr = netErr;
              }
            }
            if (!serverChunks) throw lastServerErr;
            parsedChunks = serverChunks;
          }
          setAttachments((prev) => {
            const next = [...prev];
            for (const item of parsedChunks) {
              if (!next.some((a) => a.name === item.name) && next.length < MAX_ATTACHMENTS) {
                next.push(item);
              }
            }
            return next;
          });
          slotsLeft -= parsedChunks.length;
          if (parsedChunks.length > 1) {
            toast.success(
              `Attached "${file.name}" across ${parsedChunks.length} context chunks`,
            );
          }
        } catch (err) {
          toast.error(
            err instanceof Error ? err.message : `Failed to attach "${file.name}"`,
          );
        }
      }
    } finally {
      setAttachingFiles(false);
      setUploadProgress(null);
    }
  }

  async function handleFileAttach(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    await processFiles(files);
  }

  async function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const items = Array.from(e.clipboardData?.items ?? []);
    const files: File[] = [];
    for (const item of items) {
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      await processFiles(files);
    }
  }

  function handleDragOver(e: DragEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLFormElement>) {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }

  async function handleDrop(e: DragEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    await processFiles(files);
  }

  function startNewChat() {
    abortControllerRef.current?.abort();
    setStreaming(false);
    setMessages([]);
    setThreadId(null);
    setInput("");
    isNearBottomRef.current = true;
    try {
      window.sessionStorage.removeItem(`nexus:active-thread:${workspaceId}`);
    } catch {
      // ignore storage errors
    }
  }

  async function commitRenameThread(id: string) {
    const nextTitle = editingTitle.trim();
    setEditingThreadId(null);
    if (!nextTitle) return;
    const prevThread = threads.find((t) => t.id === id);
    if (prevThread && prevThread.title === nextTitle) return;

    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, title: nextTitle } : t)),
    );
    const res = await fetch("/api/ai/threads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, threadId: id, title: nextTitle }),
    });
    if (!res.ok) {
      if (prevThread) {
        setThreads((prev) =>
          prev.map((t) => (t.id === id ? { ...t, title: prevThread.title } : t)),
        );
      }
      toast.error("Failed to rename thread");
    }
  }

  async function deleteThread(id: string) {
    const previous = threads;
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (threadId === id) {
      startNewChat();
    }
    const res = await fetch("/api/ai/threads", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, threadId: id }),
    });
    if (!res.ok) {
      setThreads(previous);
      toast.error("Failed to delete thread");
    }
  }

  async function selectThread(selectedThreadId: string) {
    if (streaming) return;
    setLoadingThread(true);
    try {
      const res = await fetch(
        `/api/ai/threads?workspaceId=${encodeURIComponent(workspaceId)}&threadId=${encodeURIComponent(selectedThreadId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        toast.error("Failed to load thread");
        return;
      }
      try {
        window.sessionStorage.setItem(
          `nexus:active-thread:${workspaceId}`,
          selectedThreadId,
        );
      } catch {
        // ignore storage errors
      }
      const json = (await res.json()) as {
        success?: boolean;
        data?: {
          id: string;
          model: string;
          messages: Array<{
            id: string;
            role: string;
            content: string;
            model: string;
            tokenCount: number;
            citationsJson: string;
          }>;
        };
      };
      if (!json.success || !json.data) return;

      setThreadId(json.data.id);
      setMessages(
        json.data.messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => {
            let parsedCitations: ContextItem[] = [];
            try {
              const raw = JSON.parse(m.citationsJson) as unknown;
              if (Array.isArray(raw)) {
                parsedCitations = raw as ContextItem[];
              }
            } catch {
              parsedCitations = [];
            }
            return {
              id: m.id,
              role: m.role as "user" | "assistant",
              content: m.content,
              engineLabel: m.model,
              tokens: m.tokenCount,
              citations: parsedCitations,
            };
          }),
      );
      isNearBottomRef.current = true;
    } finally {
      setLoadingThread(false);
    }
  }

  async function copyMessage(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function stopStreaming() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreaming(false);
  }

  async function sendPrompt(promptText: string) {
    if (!promptText.trim() || streaming) return;

    idCounterRef.current += 1;
    const seq = idCounterRef.current;

    const userMsg: ChatMessage = {
      id: `user-${seq}`,
      role: "user",
      content: promptText.trim(),
      citations: mentions,
    };

    const assistantId = `assistant-${seq}`;
    isNearBottomRef.current = true;
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch(apiConfig.endpoints.aiChat, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          workspaceId,
          threadId,
          model,
          message: userMsg.content,
          mentions: mentions.map((m) => ({
            type: m.type,
            id: m.id,
          })),
          attachments,
        }),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        const retry = response.headers.get("Retry-After");
        if (response.status === 429 && retry) {
          throw new Error(`Rate limited. Retry in ${retry}s.`);
        }
        throw new Error(err.message ?? "AI request failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Streaming body unavailable");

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

          let evt: {
            type: string;
            threadId?: string;
            provider?: string;
            engineLabel?: string;
            citations?: ContextItem[];
            text?: string;
            tokens?: number;
            message?: string;
          };
          try {
            evt = JSON.parse(trimmed) as typeof evt;
          } catch {
            continue;
          }

          if (evt.type === "meta") {
            if (evt.threadId) {
              const activeId = evt.threadId;
              setThreadId(activeId);
              try {
                window.sessionStorage.setItem(
                  `nexus:active-thread:${workspaceId}`,
                  activeId,
                );
              } catch {
                // ignore storage errors
              }
              setThreads((prev) => {
                if (prev.some((t) => t.id === activeId)) return prev;
                return [
                  {
                    id: activeId,
                    title: promptText.trim().slice(0, 60),
                    model,
                    updatedAt: new Date().toISOString(),
                  },
                  ...prev,
                ];
              });
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      provider: evt.provider,
                      engineLabel: evt.engineLabel,
                      citations: evt.citations ?? [],
                    }
                  : m,
              ),
            );
          } else if (evt.type === "token" && evt.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + evt.text }
                  : m,
              ),
            );
          } else if (evt.type === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      tokens: evt.tokens,
                      provider: evt.provider ?? m.provider,
                      engineLabel: evt.engineLabel ?? m.engineLabel,
                    }
                  : m,
              ),
            );
          } else if (evt.type === "error") {
            throw new Error(evt.message ?? "Stream interrupted");
          }
        }
      }

      void loadThreads();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.content
              ? { ...m, content: "_Generation stopped by user._" }
              : m,
          ),
        );
      } else {
        const msg = error instanceof Error ? error.message : "Copilot error";
        toast.error(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: m.content
                    ? `${m.content}\n\n**Error:** ${msg}`
                    : `**Error:** ${msg}`,
                }
              : m,
          ),
        );
      }
    } finally {
      abortControllerRef.current = null;
      setStreaming(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

  const hasRagContext =
    mentions.length > 0 ||
    messages.some((m) => (m.citations?.length ?? 0) > 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <div
        className={`${
          contextDrawerOpen ? "block" : "hidden"
        } bg-card border-border space-y-4 rounded-xl border p-4 lg:col-span-1 lg:block`}
      >
        <div className="flex items-center justify-between lg:hidden">
          <span className="text-muted-foreground text-xs font-semibold uppercase">
            Workspace Context
          </span>
          <button
            type="button"
            onClick={() => setContextDrawerOpen(false)}
            aria-label="Close context drawer"
            className="hover:bg-accent rounded p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={startNewChat}
          className="border-border bg-secondary/60 hover:bg-accent flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Thread</span>
        </button>

        <div>
          <label className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            Model Routing
          </label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="border-input bg-background mt-1.5 w-full rounded-lg border px-3 py-2 text-xs font-medium outline-none"
          >
            {apiConfig.ai.availableModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.creditCost} credit)
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase">
              <History className="h-3.5 w-3.5" />
              <span>Recent Threads</span>
            </p>
            {archivedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setShowArchived((s) => !s)}
                className="text-muted-foreground hover:text-foreground text-[10px] underline underline-offset-2"
              >
                {showArchived
                  ? "Hide archived"
                  : `Archived (${archivedIds.length})`}
              </button>
            )}
          </div>
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
            {threads.filter((t) =>
              showArchived ? true : !archivedIds.includes(t.id),
            ).length === 0 ? (
              <p className="text-muted-foreground text-xs">
                No saved threads yet.
              </p>
            ) : (
              threads
                .filter((t) =>
                  showArchived ? true : !archivedIds.includes(t.id),
                )
                .map((t) => (
                <div
                  key={t.id}
                  className={`group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs transition ${
                    threadId === t.id
                      ? "bg-secondary text-brand border-border border font-medium"
                      : "hover:bg-accent"
                  }`}
                >
                  {editingThreadId === t.id ? (
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onBlur={() => void commitRenameThread(t.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void commitRenameThread(t.id);
                        } else if (e.key === "Escape") {
                          setEditingThreadId(null);
                        }
                      }}
                      autoFocus
                      className="border-input bg-background min-w-0 flex-1 rounded border px-1.5 py-0.5 text-xs outline-none"
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={loadingThread || streaming}
                        onClick={() => void selectThread(t.id)}
                        className="min-w-0 flex-1 truncate text-left"
                      >
                        {t.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingThreadId(t.id);
                          setEditingTitle(t.title);
                        }}
                        aria-label={`Rename thread ${t.title}`}
                        className="text-muted-foreground hover:text-foreground shrink-0 opacity-70 group-hover:opacity-100"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchiveThread(t.id)}
                        aria-label={
                          archivedIds.includes(t.id)
                            ? `Restore thread ${t.title}`
                            : `Archive thread ${t.title}`
                        }
                        title={
                          archivedIds.includes(t.id)
                            ? "Restore thread"
                            : "Hide / archive thread"
                        }
                        className="text-muted-foreground hover:text-foreground shrink-0 opacity-70 group-hover:opacity-100"
                      >
                        {archivedIds.includes(t.id) ? (
                          <ArchiveRestore className="h-3 w-3" />
                        ) : (
                          <Archive className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteThread(t.id)}
                        aria-label={`Delete thread ${t.title}`}
                        className="text-muted-foreground hover:text-destructive shrink-0 opacity-70 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            @Mention Docs
          </p>
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
            {docs.length === 0 ? (
              <p className="text-muted-foreground text-xs">No docs yet.</p>
            ) : (
              docs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() =>
                    addMention({ type: "doc", id: doc.id, title: doc.title })
                  }
                  className="hover:bg-accent flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition"
                >
                  <FileText className="text-brand h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{doc.title}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div>
          <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            @Mention Tasks
          </p>
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
            {tasks.length === 0 ? (
              <p className="text-muted-foreground text-xs">No tasks yet.</p>
            ) : (
              tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() =>
                    addMention({ type: "task", id: task.id, title: task.title })
                  }
                  className="hover:bg-accent flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition"
                >
                  <CheckSquare className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span className="truncate">{task.title}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="bg-card border-border flex h-[calc(100dvh-11rem)] min-h-[460px] flex-col overflow-hidden rounded-xl border lg:col-span-3 lg:h-[640px]">
        <div className="border-border bg-card flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setContextDrawerOpen((v) => !v)}
              aria-label="Toggle workspace context"
              className="border-border hover:bg-accent inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs lg:hidden"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
              <span>Context</span>
            </button>
            <Bot className="text-brand h-4 w-4 shrink-0" />
            <span className="truncate text-sm font-semibold">
              Context-Aware Copilot
            </span>
          </div>
          <div className="text-muted-foreground flex items-center gap-3 text-xs">
            {hasRagContext && (
              <span className="border-border bg-secondary text-brand inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium">
                <Sparkles className="h-3 w-3" />
                RAG Citations Grounded
              </span>
            )}
            {threadId && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                Memory Active
              </span>
            )}
          </div>
        </div>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5"
        >
          {loadingThread ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="border-border bg-secondary text-brand rounded-xl border p-3.5">
                <Bot className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                How can I help your workspace today?
              </h3>
              <p className="text-muted-foreground mt-1 max-w-md text-xs">
                Attach Docs or Tasks from the left sidebar for server-grounded
                citations, or pick a prompt below.
              </p>

              <div className="mt-6 grid max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="border-border bg-secondary/40 hover:border-brand/60 hover:bg-secondary/80 rounded-xl border p-3 text-left text-xs transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user"
                    ? "flex justify-end"
                    : "flex items-start gap-3"
                }
              >
                {msg.role === "assistant" && (
                  <div className="border-border bg-secondary text-brand mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={
                    msg.role === "user"
                      ? "bg-brand text-brand-foreground max-w-xl rounded-2xl px-4 py-3 text-sm"
                      : "bg-secondary/40 border-border min-w-0 flex-1 rounded-2xl border px-5 py-4"
                  }
                >
                  {msg.role === "user" &&
                    msg.citations &&
                    msg.citations.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {msg.citations.map((c) => (
                          <span
                            key={`${c.type}-${c.id}`}
                            className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-medium"
                          >
                            @{c.type}: {c.title}
                          </span>
                        ))}
                      </div>
                    )}

                  {msg.role === "user" ? (
                    <div className="flex items-start gap-2">
                      <p className="leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                      <User className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-75" />
                    </div>
                  ) : (
                    <>
                      <MarkdownRenderer content={msg.content} />

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="border-border/50 mt-3 flex flex-wrap gap-1.5 border-t pt-2.5">
                          {msg.citations.map((c, idx) => (
                            <Link
                              key={`${c.type}-${c.id}-${idx}`}
                              href={
                                c.type === "doc"
                                  ? `/documents?docId=${c.id}`
                                  : `/tasks?taskId=${c.id}`
                              }
                              title={c.snippetRange ?? c.excerpt}
                              className="border-border bg-background/80 hover:border-brand/60 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition"
                            >
                              {c.type === "doc" ? (
                                <FileText className="h-3 w-3 text-indigo-400" />
                              ) : (
                                <CheckSquare className="h-3 w-3 text-sky-400" />
                              )}
                              <span>
                                [{idx + 1}] {c.title}
                              </span>
                              {c.snippetRange && (
                                <span className="text-muted-foreground font-mono text-[10px]">
                                  ({c.snippetRange})
                                </span>
                              )}
                            </Link>
                          ))}
                        </div>
                      )}

                      {msg.content && (
                        <div className="border-border/60 text-muted-foreground mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]">
                          <span className="font-mono">
                            {msg.engineLabel ??
                              (msg.provider === "gemini"
                                ? "Gemini 2.5 Flash"
                                : msg.provider === "openai"
                                  ? "GPT-4o Mini"
                                  : "Deterministic demo engine")}
                            {typeof msg.tokens === "number" && msg.tokens > 0
                              ? ` • ${msg.tokens} tokens`
                              : ""}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(() => {
                              const msgIdx = messages.findIndex(
                                (m) => m.id === msg.id,
                              );
                              const prevUserPrompt =
                                msgIdx > 0 && messages[msgIdx - 1]?.role === "user"
                                  ? messages[msgIdx - 1].content
                                  : undefined;
                              return shouldRenderArtifactToolbar(
                                prevUserPrompt,
                                msg.content,
                              ) ? (
                                <ExportToolbar
                                  compact
                                  content={msg.content}
                                  workspaceId={workspaceId}
                                  subtitle="Nexus AI Copilot — Deliverable Report"
                                />
                              ) : null;
                            })()}
                            <button
                              type="button"
                              onClick={() => void copyMessage(msg.id, msg.content)}
                              className="hover:text-foreground inline-flex items-center gap-1 rounded px-2 py-1 transition"
                            >
                              {copiedId === msg.id ? (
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
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={(e) => void handleDrop(e)}
          className={`border-border bg-card relative shrink-0 border-t p-4 transition ${
            isDragging ? "ring-brand bg-brand/5 ring-2 ring-inset" : ""
          }`}
        >
          {mentionQuery !== null && mentionCandidates.length > 0 && (
            <div
              role="listbox"
              aria-label="Mention workspace docs or tasks"
              aria-activedescendant={`mention-opt-${activeMentionIndex}`}
              className="bg-popover border-border absolute right-4 bottom-full left-4 z-30 mb-2 max-h-56 overflow-y-auto rounded-xl border p-1.5 shadow-md"
            >
              {mentionCandidates.map((item, idx) => (
                <button
                  key={`${item.type}-${item.id}`}
                  id={`mention-opt-${idx}`}
                  role="option"
                  aria-selected={idx === activeMentionIndex}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectInlineMention(item);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                    idx === activeMentionIndex
                      ? "bg-brand text-brand-foreground"
                      : "hover:bg-accent"
                  }`}
                >
                  {item.type === "doc" ? (
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <CheckSquare className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate font-medium">{item.title}</span>
                  <span className="ml-auto font-mono text-[10px] uppercase opacity-75">
                    {item.type}
                  </span>
                </button>
              ))}
            </div>
          )}

          {uploadProgress && (
            <div className="border-border bg-secondary/60 mb-2.5 rounded-lg border px-3 py-2 text-[11px]">
              <div className="flex items-center justify-between font-mono">
                <span className="truncate font-medium">
                  {uploadProgress.fileName} — {uploadProgress.stage}
                </span>
                <span>{uploadProgress.percent}%</span>
              </div>
              <div className="bg-muted mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="bg-brand h-full transition-all duration-150"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>
            </div>
          )}

          {(mentions.length > 0 || attachments.length > 0) && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {mentions.map((m) => (
                <span
                  key={`${m.type}-${m.id}`}
                  className="border-border bg-secondary text-brand inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium"
                >
                  <span>
                    @{m.type}: {m.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeMention(m.id)}
                    aria-label="Remove mention"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {attachments.map((a) => (
                <span
                  key={a.name}
                  className="border-border bg-secondary text-foreground inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] font-medium"
                >
                  {a.kind === "image" && a.dataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={a.dataUrl}
                      alt={a.name}
                      className="h-5 w-5 rounded object-cover"
                    />
                  ) : a.kind === "image" ? (
                    <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                  ) : a.kind === "code" ? (
                    <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-indigo-400" />
                  )}
                  <span className="max-w-[160px] truncate">{a.name}</span>
                  <span className="text-muted-foreground text-[10px]">
                    ({Math.max(1, Math.ceil(a.sizeBytes / 1024))} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(a.name)}
                    aria-label={`Remove attachment ${a.name}`}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_ACCEPT_ATTR}
              multiple
              onChange={(e) => void handleFileAttach(e)}
              className="hidden"
              aria-label="Attach images, documents, or code files"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={streaming || attachingFiles || attachments.length >= MAX_ATTACHMENTS}
              title="Attach images (PNG/JPG/WEBP/GIF), PDF/DOCX/TXT/MD/CSV/JSON, or code files (max 5)"
              aria-label="Attach images, documents, or code files"
              className="border-border bg-secondary hover:bg-accent inline-flex shrink-0 items-center justify-center rounded-xl border px-3 py-2.5 text-xs transition disabled:opacity-50"
            >
              {attachingFiles ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Paperclip className="h-4 w-4" />
              )}
            </button>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              onPaste={(e) => void handlePaste(e)}
              placeholder="Message Copilot, paste/drop images or files, or type @ for docs/tasks..."
              className="border-input bg-background focus:border-ring min-w-0 flex-1 rounded-xl border px-4 py-2.5 text-sm outline-none"
            />
            {streaming ? (
              <button
                type="button"
                onClick={stopStreaming}
                className="bg-destructive text-destructive-foreground inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:opacity-90"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>Send</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
