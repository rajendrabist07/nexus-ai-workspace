"use client";

import { FormEvent, useState } from "react";
import { Bot, CheckSquare, FileText, Loader2, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { apiConfig } from "@/config/api";

interface ContextItem {
  type: "doc" | "task";
  id: string;
  title: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: ContextItem[];
}

interface CopilotChatProps {
  workspaceId: string;
  docs: Array<{ id: string; title: string }>;
  tasks: Array<{ id: string; title: string }>;
}

export function CopilotChat({ workspaceId, docs, tasks }: CopilotChatProps) {
  const [model, setModel] = useState<string>(apiConfig.ai.defaultModel);
  const [input, setInput] = useState("");
  const [mentions, setMentions] = useState<ContextItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);

  function addMention(item: ContextItem) {
    if (!mentions.some((m) => m.id === item.id && m.type === item.type)) {
      setMentions((prev) => [...prev, item]);
    }
  }

  function removeMention(id: string) {
    setMentions((prev) => prev.filter((m) => m.id !== id));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!input.trim() || streaming) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: input.trim(),
      citations: mentions,
    };

    const assistantId = `assistant-${Date.now()}`;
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
      if (nextThreadId) setThreadId(nextThreadId);

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Streaming body unavailable");

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: accumulated } : m,
          ),
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Copilot error";
      toast.error(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: `Error: ${msg}` } : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <div className="bg-card border-border space-y-4 rounded-xl border p-4 lg:col-span-1">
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

      <div className="bg-card border-border flex h-[620px] flex-col rounded-xl border lg:col-span-3">
        <div className="border-border flex items-center justify-between border-b px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-indigo-400" />
            <span className="text-sm font-semibold">
              Context-Aware Copilot
            </span>
          </div>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            RAG Citations Active
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Bot className="h-10 w-10 text-indigo-400" />
              <h3 className="mt-3 text-base font-semibold">
                Ask anything about your workspace
              </h3>
              <p className="text-muted-foreground mt-1 max-w-md text-xs">
                Select Docs or Tasks from the left sidebar to ground answers
                with verified citations. Works out-of-the-box with streaming.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user"
                    ? "ml-auto max-w-2xl rounded-xl bg-indigo-600 px-4 py-3 text-sm text-white"
                    : "bg-secondary/60 border-border max-w-2xl rounded-xl border px-4 py-3 text-sm"
                }
              >
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {msg.citations.map((c) => (
                      <span
                        key={`${c.type}-${c.id}`}
                        className="rounded bg-black/20 px-2 py-0.5 text-[10px] font-medium"
                      >
                        @{c.type}: {c.title}
                      </span>
                    ))}
                  </div>
                )}
                <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap">
                  {msg.content || "..."}
                </pre>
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
              placeholder="Ask Copilot to synthesize specs, summarize tasks, or plan sprints..."
              className="border-input bg-background focus:border-ring flex-1 rounded-lg border px-3.5 py-2.5 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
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
