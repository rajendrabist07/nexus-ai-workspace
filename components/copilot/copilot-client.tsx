"use client";

import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MessagesSquare, Send, Plus, Sparkles, Trash2 } from "lucide-react";
import { initials, avatarGradient, formatRelativeTime } from "@/lib/utils";
import { getAiProviderLabel } from "@/config/api";

interface ChatMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt?: string;
}

interface Thread {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
}

interface CopilotClientProps {
  workspaceId: string;
  threads: Thread[];
  activeThreadId: string | null;
  initialMessages: ChatMessage[];
}

interface SseEvent {
  type: "start" | "delta" | "done" | "error";
  text?: string;
  balance?: number;
  message?: string;
}

const NEXUS_AVATAR = avatarGradient("nexus");
const ME_AVATAR = avatarGradient("me");

export function CopilotClient({
  workspaceId,
  threads,
  activeThreadId,
  initialMessages,
}: CopilotClientProps) {
  const [selectedThreadId, setSelectedThreadId] = React.useState<string | null>(
    activeThreadId ?? threads[0]?.id ?? null,
  );
  const [messages, setMessages] = React.useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [streamingText, setStreamingText] = React.useState("");
  const [threadList, setThreadList] = React.useState<Thread[]>(threads);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Derive the active thread from the thread list + selected id, rather than
  // storing the object and syncing it in an effect.
  const activeThread = React.useMemo(
    () => threadList.find((t) => t.id === selectedThreadId) ?? threadList[0] ?? null,
    [threadList, selectedThreadId],
  );

  React.useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, streamingText]);

  const selectThread = (thread: Thread) => {
    setSelectedThreadId(thread.id);
    setMessages([]);
    setStreamingText("");
    fetch(`/api/ai/threads/${thread.id}?workspaceId=${workspaceId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.messages) {
          setMessages(
            data.messages.map((m: ChatMessage) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              createdAt: m.createdAt,
            })),
          );
        }
      })
      .catch(() => {});
  };

  const createThread = async () => {
    const response = await fetch(`/api/ai/threads?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New chat" }),
    });
    const data = await response.json();
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not create thread.");
      return;
    }
    const thread: Thread = {
      id: data.thread.id,
      title: data.thread.title,
      model: data.thread.model,
      updatedAt: data.thread.updatedAt,
    };
    setThreadList((prev) => [thread, ...prev]);
    setSelectedThreadId(thread.id);
    setMessages([]);
  };

  const deleteThread = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const response = await fetch(
      `/api/ai/threads/${id}?workspaceId=${workspaceId}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      toast.error("Could not delete thread.");
      return;
    }
    setThreadList((prev) => prev.filter((t) => t.id !== id));
    if (selectedThreadId === id) {
      setSelectedThreadId(null);
      setMessages([]);
    }
  };

  const send = async () => {
    const content = input.trim();
    if (!content || streaming || !activeThread) return;

    setInput("");
    setStreaming(true);
    setStreamingText("");

    const userId = `u-${Math.random().toString(36).slice(2)}`;
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "USER", content },
    ]);

    // Local accumulator for the assistant turn — avoids state/ref races.
    let assistantText = "";

    try {
      const response = await fetch(`/api/ai/stream?workspaceId=${workspaceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: activeThread.id, content }),
      });

      if (!response.ok || !response.body) {
        const err = await response.json().catch(() => ({}));
        toast.error(err.error?.message ?? "AI request failed.");
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (!raw) continue;
          const event = JSON.parse(raw) as SseEvent;

          if (event.type === "delta" && event.text) {
            assistantText += event.text;
            setStreamingText(assistantText);
          } else if (event.type === "done") {
            finished = true;
            if (event.balance !== undefined) {
              toast.success(`Credits balance: ${event.balance.toLocaleString()}`);
            }
          } else if (event.type === "error") {
            toast.error(event.message ?? "AI stream error.");
          }
        }
      }

      // Persist the assistant message once the stream ends.
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Math.random().toString(36).slice(2)}`,
          role: "ASSISTANT",
          content: assistantText,
        },
      ]);
      setStreamingText("");
      if (!finished && assistantText) {
        // Stream ended without an explicit done event — still persist.
      }

      // Refresh the thread list (title/timestamp may have changed).
      const listRes = await fetch(`/api/ai/threads?workspaceId=${workspaceId}`);
      const listData = await listRes.json();
      if (listData?.threads) setThreadList(listData.threads);
    } catch {
      toast.error("The AI connection was interrupted.");
      if (assistantText) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Math.random().toString(36).slice(2)}`,
            role: "ASSISTANT",
            content: assistantText,
          },
        ]);
      }
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="grid h-[calc(100vh-8rem)] grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
      {/* Thread list */}
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Conversations</CardTitle>
          <Button size="icon-sm" variant="ghost" onClick={createThread} aria-label="New chat">
            <Plus className="size-4" />
          </Button>
        </CardHeader>
        <CardContent className="flex-1 overflow-auto space-y-1">
          {threadList.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No conversations yet. Start a new chat.
            </p>
          )}
          {threadList.map((thread) => (
            <button
              key={thread.id}
              onClick={() => selectThread(thread)}
              className={`group flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted ${
                activeThread?.id === thread.id ? "bg-muted" : ""
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{thread.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatRelativeTime(thread.updatedAt)}
                </span>
              </span>
              <span
                onClick={(e) => deleteThread(thread.id, e)}
                className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
              >
                <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Chat panel */}
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessagesSquare className="size-4" />
            {activeThread?.title ?? "AI Copilot"}
          </CardTitle>
          <Badge variant="secondary" className="gap-1">
            <Sparkles className="size-3" />
            {getAiProviderLabel()}
          </Badge>
        </CardHeader>

        <div ref={scrollRef} className="flex-1 overflow-auto p-4">
          {messages.length === 0 && !streamingText && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="size-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                Ask your AI copilot anything
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                It&apos;s grounded in your workspace — mention documents, tasks or
                projects to get context-aware answers.
              </p>
            </div>
          )}

          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.role === "USER" ? "flex-row-reverse" : ""}`}
              >
                <div
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ${
                    message.role === "USER" ? ME_AVATAR : NEXUS_AVATAR
                  }`}
                >
                  {message.role === "USER" ? initials("You") : initials("Nexus")}
                </div>
                <div
                  className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
                    message.role === "USER"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {streamingText && (
              <div className="flex gap-3">
                <div
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ${NEXUS_AVATAR}`}
                >
                  {initials("Nexus")}
                </div>
                <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl bg-muted px-4 py-2.5 text-sm">
                  {streamingText}
                  <span className="ml-1 inline-block animate-pulse">▍</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t p-4">
          <div className="flex items-end gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Message the copilot…  (Enter to send, Shift+Enter for newline)"
              rows={2}
              disabled={streaming || !activeThread}
              className="resize-none"
            />
            <Button
              onClick={send}
              disabled={streaming || !input.trim() || !activeThread}
              size="icon-lg"
            >
              <Send className="size-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
