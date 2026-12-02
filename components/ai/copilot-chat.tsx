"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  CheckSquare,
  Copy,
  FileText,
  Loader2,
  Plus,
  Send,
  Sparkles,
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
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: string;
  tokens?: string;
  citations?: ContextItem[];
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
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const idCounterRef = useRef(0);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  function addMention(item: ContextItem) {
    if (!mentions.some((m) => m.id === item.id && m.type === item.type)) {
      setMentions((prev) => [...prev, item]);
    }
  }

  function removeMention(id: string) {
    setMentions((prev) => prev.filter((m) => m.id !== id));
  }

  function startNewChat() {
    setMessages([]);
    setThreadId(null);
    setInput("");
  }

  async function copyMessage(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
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
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setStreaming(true);

    try {
      const response = await fetch(apiConfig.endpoints.aiChat, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          threadId,
          model,
          message: userMsg.content,
          mentions,
        }),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(err.message ?? "AI request failed");
      }

      const nextThreadId = response.headers.get("X-Thread-Id");
      const provider = response.headers.get("X-Ai-Provider") ?? undefined;
      const tokens = response.headers.get("X-Ai-Tokens") ?? undefined;
      if (nextThreadId) setThreadId(nextThreadId);

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Streaming body unavailable");

      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content + chunk, provider, tokens }
              : m,
          ),
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Copilot error";
      toast.error(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: `**Error:** ${msg}` } : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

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
          <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            @Mention Docs
          </p>
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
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
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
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

      <div className="bg-card border-border flex h-[640px] flex-col rounded-xl border lg:col-span-3">
        <div className="border-border flex items-center justify-between border-b px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-indigo-400" />
            <span className="text-sm font-semibold">
              Context-Aware Copilot
            </span>
          </div>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            RAG Citations &amp; Memory Active
          </span>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="rounded-2xl bg-indigo-500/15 p-3.5 text-indigo-400">
                <Bot className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                How can I help your workspace today?
              </h3>
              <p className="text-muted-foreground mt-1 max-w-md text-xs">
                Attach Docs or Tasks from the left sidebar for grounded RAG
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
                  {msg.citations && msg.citations.length > 0 && (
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
                      {msg.content && (
                        <div className="border-border/60 text-muted-foreground mt-3 flex items-center justify-between border-t pt-2.5 text-[11px]">
                          <span className="font-mono">
                            {msg.provider === "gemini"
                              ? "Gemini 2.5 Flash"
                              : msg.provider === "openai"
                                ? "OpenAI"
                                : "Nexus Engine"}
                            {msg.tokens ? ` • ${msg.tokens} tokens` : ""}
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

        <form onSubmit={handleSubmit} className="border-border border-t p-4">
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
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
            >
              {streaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
