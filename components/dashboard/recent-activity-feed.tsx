"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Activity, RefreshCw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  clearActivityLogsAction,
  deleteActivityLogAction,
} from "@/actions/workspace";

export interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string | Date;
  user?: {
    name: string | null;
    email: string;
  } | null;
}

interface RecentActivityFeedProps {
  workspaceId: string | null;
  initialLogs: ActivityLogItem[];
}

function formatRelativeTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

export function RecentActivityFeed({
  workspaceId,
  initialLogs,
}: RecentActivityFeedProps) {
  const router = useRouter();
  const [logs, setLogs] = useState<ActivityLogItem[]>(initialLogs);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [prevInitial, setPrevInitial] = useState(initialLogs);
  if (initialLogs !== prevInitial) {
    setPrevInitial(initialLogs);
    setLogs(initialLogs);
    setDismissedIds([]);
  }

  const refreshFeed = useCallback(async () => {
    if (!workspaceId) return;
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/workspaces/activity?workspaceId=${encodeURIComponent(workspaceId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        success?: boolean;
        logs?: ActivityLogItem[];
      };
      if (data.success && Array.isArray(data.logs)) {
        setLogs(data.logs);
        setDismissedIds([]);
      }
    } catch {
      // ignore transient poll failures
    } finally {
      setRefreshing(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const onFocus = () => {
      void refreshFeed();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [workspaceId, refreshFeed]);

  const visibleLogs = logs.filter((l) => !dismissedIds.includes(l.id));

  function handleDeleteLog(logId: string) {
    if (!workspaceId) return;
    setDismissedIds((prev) => [...prev, logId]);

    startTransition(async () => {
      const res = await deleteActivityLogAction(workspaceId, logId);
      if (!res.success) {
        setDismissedIds((prev) => prev.filter((id) => id !== logId));
        toast.error(res.error ?? "Failed to remove activity log");
        return;
      }
      setLogs((prev) => prev.filter((l) => l.id !== logId));
      router.refresh();
    });
  }

  function handleClearAll() {
    if (!workspaceId || visibleLogs.length === 0) return;
    const allIds = visibleLogs.map((l) => l.id);
    setDismissedIds((prev) => [...prev, ...allIds]);

    startTransition(async () => {
      const res = await clearActivityLogsAction(workspaceId);
      if (!res.success) {
        setDismissedIds((prev) => prev.filter((id) => !allIds.includes(id)));
        toast.error(res.error ?? "Only admins/owners can clear all activity");
        return;
      }
      setLogs([]);
      toast.success("Activity feed cleared");
      router.refresh();
    });
  }

  return (
    <div className="bg-card border-border rounded-xl border p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="text-brand h-4 w-4" />
          <h2 className="text-base font-semibold">Recent Activity</h2>
        </div>
        {workspaceId && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void refreshFeed()}
              disabled={refreshing}
              title="Refresh activity feed"
              aria-label="Refresh activity feed"
              className="text-muted-foreground hover:bg-accent hover:text-foreground rounded p-1 transition"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
            {visibleLogs.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                disabled={isPending}
                title="Clear workspace activity feed"
                aria-label="Clear workspace activity feed"
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded p-1 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {!workspaceId || visibleLogs.length === 0 ? (
        <p className="text-muted-foreground text-xs leading-relaxed">
          No workspace events recorded yet. Create a document, orchestrate a
          task, or run an AI workflow to populate your audit stream.
        </p>
      ) : (
        <ul className="space-y-3">
          {visibleLogs.map((log) => (
            <li
              key={log.id}
              className="group border-border flex items-start justify-between gap-2 border-b pb-2.5 text-xs last:border-b-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {log.action.replace(/_/g, " ")}
                </p>
                <p className="text-muted-foreground mt-0.5 truncate">
                  {log.user?.name ?? log.user?.email ?? "System"} •{" "}
                  {formatRelativeTime(log.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteLog(log.id)}
                disabled={isPending}
                aria-label="Remove activity entry"
                title="Remove entry"
                className="text-muted-foreground hover:text-destructive shrink-0 rounded p-0.5 opacity-60 transition group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
