"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Check,
  CheckSquare,
  Copy,
  FileText,
  History,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Square,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiConfig } from "@/config/api";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";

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
  "Summarize my attached workspace docs into 5 key bullet points",
  "Create a sprint execution plan with priorities and risks",
  "Draft a concise technical PRD with acceptance criteria",
  "Audit our current tasks and suggest what to ship first",
];

export function CopilotChat({ workspaceId, docs, tasks }: CopilotChatProps) {
  const [model, setModel] = useState<string>(apiConfig.ai.defaultModel);
  const [input, setInput] = useState("");
  const [mentions, setMentions] = useState<ContextItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const idCounterRef = useRef(0);

  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/ai/threads?workspaceId=${encodeURIComponent(workspaceId)}`,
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
    fetch(`/api/ai/threads?workspaceId=${encodeURIComponent(workspaceId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { success?: boolean; data?: ThreadSummary[] } | null) => {
        if (active && json?.success && Array.isArray(json.data)) {
          setThreads(json.data);
        }
      })
      .catch(() => {
        // Non-blocking thread list fetch
      });
    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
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

  function startNewChat() {
    abortControllerRef.current?.abort();
    setStreaming(false);
    setMessages([]);
    setThreadId(null);
    setInput("");
    isNearBottomRef.current = true;
  }

  async function selectThread(selectedThreadId: string) {
    if (streaming) return;
    setLoadingThread(true);
    try {
      const res = await fetch(
        `/api/ai/threads?workspaceId=${encodeURIComponent(workspaceId)}&threadId=${encodeURIComponent(selectedThreadId)}`,
      );
      if (!res.ok) {
        toast.error("Failed to load thread");
        return;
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
            title: m.title,
          })),
        }),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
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
            if (evt.threadId) setThreadId(evt.threadId);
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
      <div className="bg-card border-border space-y-4 rounded-xl border p-4 lg:col-span-1">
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
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase">
            <History className="h-3.5 w-3.5" />
            <span>Recent Threads</span>
          </p>
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
            {threads.length === 0 ? (
              <p className="text-muted-foreground text-xs">
                No saved threads yet.
              </p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={loadingThread || streaming}
                  onClick={() => void selectThread(t.id)}
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition ${
                    threadId === t.id
                      ? "bg-indigo-500/15 font-medium text-indigo-400"
                      : "hover:bg-accent"
                  }`}
                >
                  <span className="truncate">{t.title}</span>
                </button>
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
                  <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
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

      <div className="bg-card border-border flex h-[640px] flex-col overflow-hidden rounded-xl border lg:col-span-3">
        <div className="border-border bg-card flex shrink-0 items-center justify-between border-b px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-indigo-400" />
            <span className="text-sm font-semibold">
              Context-Aware Copilot
            </span>
          </div>
          <div className="text-muted-foreground flex items-center gap-3 text-xs">
            {hasRagContext && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-400">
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
              <div className="rounded-2xl bg-indigo-500/15 p-3.5 text-indigo-400">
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
                    className="border-border bg-secondary/40 hover:border-indigo-500/40 hover:bg-secondary/80 rounded-xl border p-3 text-left text-xs transition"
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
                  <div className="bg-indigo-500/15 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-indigo-400">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={
                    msg.role === "user"
                      ? "max-w-xl rounded-2xl bg-indigo-600 px-4 py-3 text-sm text-white shadow-sm"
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
                              className="border-border bg-background/80 hover:border-indigo-500/50 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition"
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
                        <div className="border-border/60 text-muted-foreground mt-3 flex items-center justify-between border-t pt-2.5 text-[11px]">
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
                          <button
                            type="button"
                            onClick={() => void copyMessage(msg.id, msg.content)}
                            className="hover:text-foreground inline-flex items-center gap-1 transition"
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
          className="border-border bg-card shrink-0 border-t p-4"
        >
          {mentions.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {mentions.map((m) => (
                <span
                  key={`${m.type}-${m.id}`}
                  className="bg-indigo-500/15 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-indigo-400"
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
            </div>
          )}

          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Message Nexus Copilot (attach @docs or @tasks for RAG)..."
              className="border-input bg-background focus:border-ring flex-1 rounded-xl border px-4 py-2.5 text-sm outline-none"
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
