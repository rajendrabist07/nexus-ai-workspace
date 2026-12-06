"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Clock,
  FileText,
  GripVertical,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  commitOrchestratedTasksAction,
  createTaskAction,
  deleteTaskAction,
  previewGoalBreakdownAction,
  updateTaskAction,
} from "@/actions/task";

type TaskStatus = "BACKLOG" | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedHours: number | null;
  aiGenerated: boolean;
  tags: string;
  sortOrder?: number;
  sourceDoc?: { id: string; title: string } | null;
}

interface ProposedTask {
  title: string;
  description: string;
  priority: TaskPriority;
  effortHours: number;
  order: number;
}

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: "TODO", label: "To Do" },
  { id: "IN_PROGRESS", label: "In Progress" },
  { id: "IN_REVIEW", label: "In Review" },
  { id: "DONE", label: "Done" },
];

const PRIORITY_BADGES: Record<
  TaskPriority,
  { className: string; Icon: typeof AlertTriangle; label: string }
> = {
  URGENT: {
    className: "bg-destructive text-destructive-foreground",
    Icon: AlertTriangle,
    label: "URGENT",
  },
  HIGH: {
    className: "bg-warn text-warn-foreground",
    Icon: ArrowUp,
    label: "HIGH",
  },
  MEDIUM: {
    className: "bg-info text-info-foreground",
    Icon: Minus,
    label: "MEDIUM",
  },
  LOW: {
    className: "bg-secondary text-muted-foreground border border-border",
    Icon: ArrowDown,
    label: "LOW",
  },
};

export function TaskBoard({
  workspaceId,
  initialTasks,
  canEdit = true,
}: {
  workspaceId: string;
  initialTasks: TaskItem[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }
  const [mobileCol, setMobileCol] = useState<TaskStatus>("TODO");
  const [goal, setGoal] = useState("");
  const [orchestrating, setOrchestrating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [proposedTasks, setProposedTasks] = useState<ProposedTask[] | null>(
    null,
  );
  const [proposedEngine, setProposedEngine] = useState<string>("");

  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("MEDIUM");
  const [creating, setCreating] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const quickAddRef = useRef<HTMLInputElement>(null);

  // Short-interval revalidation for multi-user board sync when tab is visible
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 15_000);
    return () => clearInterval(id);
  }, [router]);

  async function handleAiBreakdown(e: FormEvent) {
    e.preventDefault();
    if (!goal.trim()) return;
    setOrchestrating(true);
    try {
      const res = await previewGoalBreakdownAction({ workspaceId, goal });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "AI orchestration failed");
        return;
      }
      const data = res.data as {
        tasks: ProposedTask[];
        engineLabel?: string;
      };
      setProposedTasks(data.tasks);
      setProposedEngine(data.engineLabel ?? "Deterministic demo engine");
      toast.success(
        `Preview ready (${data.tasks.length} tasks). Review before inserting.`,
      );
    } finally {
      setOrchestrating(false);
    }
  }

  async function handleCommitProposed() {
    if (!proposedTasks || proposedTasks.length === 0) return;
    setCommitting(true);
    try {
      const res = await commitOrchestratedTasksAction({
        workspaceId,
        goal: goal.trim() || "Orchestrated Sprint Plan",
        tasks: proposedTasks,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to insert tasks");
        return;
      }
      const created = res.data as TaskItem[];
      setTasks((prev) => [...created, ...prev]);
      setProposedTasks(null);
      setGoal("");
      toast.success(`Inserted ${created.length} prioritized tasks`);
      router.refresh();
    } finally {
      setCommitting(false);
    }
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await createTaskAction({
        workspaceId,
        title: newTitle,
        status: "TODO",
        priority: newPriority,
        tags: "",
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to create task");
        return;
      }
      setTasks((prev) => [res.data as TaskItem, ...prev]);
      setNewTitle("");
      toast.success("Task added");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(
    id: string,
    status: TaskStatus,
    nextSortOrder?: number,
  ) {
    const previous = tasks;
    const current = tasks.find((t) => t.id === id);
    if (!current || (current.status === status && nextSortOrder === undefined)) {
      return;
    }

    const computedOrder =
      nextSortOrder ??
      tasks
        .filter((t) => t.status === status)
        .reduce((max, t) => Math.max(max, t.sortOrder ?? 0), 0) + 100;

    setTasks((prev) =>
      prev
        .map((t) =>
          t.id === id ? { ...t, status, sortOrder: computedOrder } : t,
        )
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    );
    const res = await updateTaskAction({
      id,
      workspaceId,
      status,
      sortOrder: computedOrder,
    });
    if (!res.success) {
      setTasks(previous);
      toast.error(res.error ?? "Update failed — reverted");
    }
  }

  async function handleDelete(id: string) {
    const previous = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    const res = await deleteTaskAction(workspaceId, id);
    if (!res.success) {
      setTasks(previous);
      toast.error(res.error ?? "Delete failed — reverted");
      return;
    }
    toast.success("Task removed");
  }

  function moveByOffset(task: TaskItem, delta: -1 | 1) {
    const idx = COLUMNS.findIndex((c) => c.id === task.status);
    const nextCol = COLUMNS[idx + delta];
    if (nextCol) {
      void handleStatusChange(task.id, nextCol.id);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleAiBreakdown}
          className="bg-card border-brand/40 space-y-3 rounded-xl border p-5"
        >
          <div className="text-brand flex items-center gap-2 text-xs font-semibold uppercase">
            <Sparkles className="h-4 w-4" />
            <span>AI Project Manager — Goal Breakdown</span>
          </div>
          <div className="flex gap-2">
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g. Launch OAuth SSO and usage billing dashboard"
              className="border-input bg-background flex-1 rounded-lg border px-3 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            />
            <button
              type="submit"
              disabled={orchestrating}
              className="bg-brand text-brand-foreground inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
            >
              {orchestrating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Orchestrate</span>
            </button>
          </div>
        </form>

        <form
          onSubmit={handleCreateTask}
          className="bg-card border-border space-y-3 rounded-xl border p-5"
        >
          <div className="text-muted-foreground text-xs font-semibold uppercase">
            Quick Add Task
          </div>
          <div className="flex gap-2">
            <input
              ref={quickAddRef}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={canEdit ? "Task title..." : "Read-only (Viewer)"}
              disabled={!canEdit}
              className="border-input bg-background flex-1 rounded-lg border px-3 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              aria-label="New task priority"
              className="border-input bg-background rounded-lg border px-2.5 py-2 text-xs outline-none"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
            <button
              type="submit"
              disabled={!canEdit || creating}
              className="bg-brand text-brand-foreground inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </form>
      </div>

      {proposedTasks && proposedTasks.length > 0 && (
        <div className="bg-card border-brand/40 space-y-4 rounded-xl border p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">
                Review Proposed Tasks ({proposedTasks.length})
              </h2>
              <p className="text-muted-foreground text-xs">
                Generated by{" "}
                <span className="font-mono font-medium">{proposedEngine}</span>.
                Edit or remove tasks before inserting into your board.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setProposedTasks(null)}
                className="border-border hover:bg-accent inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium"
              >
                <X className="h-3.5 w-3.5" />
                <span>Discard</span>
              </button>
              <button
                type="button"
                disabled={committing}
                onClick={() => void handleCommitProposed()}
                className="bg-brand text-brand-foreground inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                {committing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Insert {proposedTasks.length} Tasks</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {proposedTasks.map((pt, idx) => (
              <div
                key={`${pt.order}-${idx}`}
                className="border-border bg-secondary/30 space-y-2 rounded-lg border p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <input
                    value={pt.title}
                    onChange={(e) =>
                      setProposedTasks((prev) =>
                        prev
                          ? prev.map((item, i) =>
                              i === idx
                                ? { ...item, title: e.target.value }
                                : item,
                            )
                          : prev,
                      )
                    }
                    className="border-input bg-background flex-1 rounded border px-2 py-1 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setProposedTasks((prev) =>
                        prev ? prev.filter((_, i) => i !== idx) : prev,
                      )
                    }
                    aria-label="Remove proposed task"
                    className="text-muted-foreground hover:text-red-400 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-muted-foreground text-[11px]">
                  {pt.description}
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={pt.priority}
                    onChange={(e) =>
                      setProposedTasks((prev) =>
                        prev
                          ? prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    priority: e.target.value as TaskPriority,
                                  }
                                : item,
                            )
                          : prev,
                      )
                    }
                    className="border-input bg-background rounded border px-2 py-0.5 text-[11px]"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                  <label className="text-muted-foreground flex items-center gap-1 text-[11px]">
                    <span>Effort (h):</span>
                    <input
                      type="number"
                      min={0.25}
                      max={200}
                      step={0.5}
                      value={pt.effortHours}
                      onChange={(e) =>
                        setProposedTasks((prev) =>
                          prev
                            ? prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      effortHours: Number(e.target.value) || 1,
                                    }
                                  : item,
                              )
                            : prev,
                        )
                      }
                      className="border-input bg-background w-16 rounded border px-1.5 py-0.5 text-[11px]"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile (< md) column filter tabs */}
      <div
        role="tablist"
        aria-label="Task status columns"
        className="border-border bg-secondary flex gap-1 overflow-x-auto rounded-xl border p-1 md:hidden"
      >
        {COLUMNS.map((col) => {
          const count = tasks.filter((t) => t.status === col.id).length;
          const active = mobileCol === col.id;
          return (
            <button
              key={col.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileCol(col.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap transition ${
                active
                  ? "bg-brand text-brand-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{col.label}</span>
              <span className="font-mono text-[10px] tabular-nums opacity-85">
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col, colIdx) => {
          const colTasks = tasks.filter((t) => t.status === col.id);
          const isDropTarget = dragOverCol === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                if (dragOverCol !== col.id) setDragOverCol(col.id);
              }}
              onDragLeave={() => {
                if (dragOverCol === col.id) setDragOverCol(null);
              }}
              onDrop={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                setDragOverCol(null);
                const taskId =
                  e.dataTransfer.getData("text/plain") || draggedTaskId;
                setDraggedTaskId(null);
                if (taskId) {
                  void handleStatusChange(taskId, col.id);
                }
              }}
              className={`${
                mobileCol === col.id ? "flex" : "hidden md:flex"
              } bg-secondary/40 min-h-[260px] flex-col rounded-xl border p-3.5 transition ${
                isDropTarget
                  ? "border-brand bg-brand/5"
                  : "border-border"
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  {col.label}
                </span>
                <span className="bg-background border-border rounded-full border px-2 py-0.5 font-mono text-[10px] tabular-nums">
                  {colTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5">
                {colTasks.length === 0 ? (
                  <div className="bg-ledger-grid border-border/70 text-muted-foreground flex h-36 flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs">
                    <p>No tasks in {col.label}</p>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => quickAddRef.current?.focus()}
                        className="text-brand mt-2 font-medium hover:underline"
                      >
                        + Add a task
                      </button>
                    )}
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const badge =
                      PRIORITY_BADGES[task.priority] ?? PRIORITY_BADGES.MEDIUM;
                    const PriorityIcon = badge.Icon;
                    return (
                    <div
                      key={task.id}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        if (!canEdit) return;
                        setDraggedTaskId(task.id);
                        e.dataTransfer.setData("text/plain", task.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol(null);
                      }}
                      onDragOver={(e) => {
                        if (!canEdit) return;
                        e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (!canEdit) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverCol(null);
                        const sourceId =
                          e.dataTransfer.getData("text/plain") || draggedTaskId;
                        setDraggedTaskId(null);
                        if (!sourceId || sourceId === task.id) return;
                        const colList = colTasks;
                        const targetIdx = colList.findIndex((t) => t.id === task.id);
                        const prevTask = targetIdx > 0 ? colList[targetIdx - 1] : null;
                        const prevOrder = prevTask?.sortOrder ?? (task.sortOrder ?? 100) - 100;
                        const nextOrder = (prevOrder + (task.sortOrder ?? 100)) / 2;
                        void handleStatusChange(sourceId, col.id, nextOrder);
                      }}
                      className="bg-card border-border group hover:border-brand/60 rounded-lg border p-3 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-1.5">
                          <GripVertical
                            className="text-muted-foreground/60 mt-0.5 h-3.5 w-3.5 shrink-0 cursor-grab"
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold leading-snug">
                            {task.title}
                          </span>
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleDelete(task.id)}
                            aria-label={`Delete task ${task.title}`}
                            className="text-muted-foreground hover:text-destructive shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {task.description && (
                        <p className="text-muted-foreground mt-1.5 line-clamp-2 text-[11px]">
                          {task.description}
                        </p>
                      )}

                      {task.sourceDoc && (
                        <Link
                          href={`/documents?docId=${task.sourceDoc.id}`}
                          className="border-border bg-secondary/60 text-brand mt-2 inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium hover:underline"
                        >
                          <FileText className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">{task.sourceDoc.title}</span>
                        </Link>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.className}`}
                          >
                            <PriorityIcon className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>
                          {task.estimatedHours && (
                            <span className="text-muted-foreground inline-flex items-center gap-0.5 font-mono text-[10px] tabular-nums">
                              <Clock className="h-3 w-3" />
                              {task.estimatedHours}h
                            </span>
                          )}
                        </div>

                        {canEdit && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={colIdx === 0}
                              onClick={() => moveByOffset(task, -1)}
                              aria-label={`Move ${task.title} left`}
                              className="border-border hover:bg-accent rounded border p-0.5 disabled:opacity-30"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <select
                              value={task.status}
                              aria-label={`Status for ${task.title}`}
                              onChange={(e) =>
                                handleStatusChange(
                                  task.id,
                                  e.target.value as TaskStatus,
                                )
                              }
                              className="border-border bg-background rounded border px-1.5 py-0.5 text-[10px] outline-none"
                            >
                              {COLUMNS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={colIdx === COLUMNS.length - 1}
                              onClick={() => moveByOffset(task, 1)}
                              aria-label={`Move ${task.title} right`}
                              className="border-border hover:bg-accent rounded border p-0.5 disabled:opacity-30"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
