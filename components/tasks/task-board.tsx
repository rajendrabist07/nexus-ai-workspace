"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  breakdownGoalAction,
  createTaskAction,
  deleteTaskAction,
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
}

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: "TODO", label: "To Do" },
  { id: "IN_PROGRESS", label: "In Progress" },
  { id: "IN_REVIEW", label: "In Review" },
  { id: "DONE", label: "Done" },
];

export function TaskBoard({
  workspaceId,
  initialTasks,
}: {
  workspaceId: string;
  initialTasks: TaskItem[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [goal, setGoal] = useState("");
  const [orchestrating, setOrchestrating] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("MEDIUM");
  const [creating, setCreating] = useState(false);

  async function handleAiBreakdown(e: FormEvent) {
    e.preventDefault();
    if (!goal.trim()) return;
    setOrchestrating(true);
    try {
      const res = await breakdownGoalAction({ workspaceId, goal });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "AI orchestration failed");
        return;
      }
      const created = res.data as TaskItem[];
      setTasks((prev) => [...created, ...prev]);
      setGoal("");
      toast.success(`Generated ${created.length} prioritized tasks`);
      router.refresh();
    } finally {
      setOrchestrating(false);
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

  async function handleStatusChange(id: string, status: TaskStatus) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    const res = await updateTaskAction({ id, workspaceId, status });
    if (!res.success) {
      toast.error(res.error ?? "Update failed");
      router.refresh();
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteTaskAction(workspaceId, id);
    if (res.success) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      toast.success("Task removed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleAiBreakdown}
          className="bg-card border-indigo-500/30 space-y-3 rounded-xl border p-5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400">
            <Sparkles className="h-4 w-4" />
            <span>AI Project Manager — Goal Breakdown</span>
          </div>
          <div className="flex gap-2">
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g. Launch OAuth SSO and usage billing dashboard"
              className="border-input bg-background flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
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
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Task title..."
              className="border-input bg-background flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              className="border-input bg-background rounded-lg border px-2.5 py-2 text-xs outline-none"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
            <button
              type="submit"
              disabled={creating}
              className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.id);
          return (
            <div
              key={col.id}
              className="bg-secondary/30 border-border flex flex-col rounded-xl border p-3.5"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  {col.label}
                </span>
                <span className="bg-background border-border rounded-full border px-2 py-0.5 font-mono text-[10px]">
                  {colTasks.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {colTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-card border-border rounded-lg border p-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold leading-snug">
                        {task.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(task.id)}
                        aria-label="Delete task"
                        className="text-muted-foreground hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {task.description && (
                      <p className="text-muted-foreground mt-1.5 line-clamp-2 text-[11px]">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="bg-secondary rounded px-1.5 py-0.5 font-mono text-[10px] font-medium">
                          {task.priority}
                        </span>
                        {task.estimatedHours && (
                          <span className="text-muted-foreground inline-flex items-center gap-0.5 text-[10px]">
                            <Clock className="h-3 w-3" />
                            {task.estimatedHours}h
                          </span>
                        )}
                      </div>

                      <select
                        value={task.status}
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
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
