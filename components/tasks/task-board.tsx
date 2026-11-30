"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  Trash2,
  Sparkles,
  GripVertical,
  Calendar,
  User as UserIcon,
} from "lucide-react";
import { initials, avatarGradient, formatDate } from "@/lib/utils";
import type { TaskStatus, TaskPriority } from "@prisma/client";

const STATUSES: TaskStatus[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
];

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  LOW: "bg-slate-100 text-slate-700",
  MEDIUM: "bg-sky-100 text-sky-700",
  HIGH: "bg-amber-100 text-amber-700",
  URGENT: "bg-rose-100 text-rose-700",
};

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  aiGenerated: boolean;
  projectId: string;
}

interface ProjectItem {
  id: string;
  name: string;
  color: string;
}

export function TaskBoardClient({
  workspaceId,
  tasks,
  projects,
}: {
  workspaceId: string;
  tasks: TaskItem[];
  projects: ProjectItem[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<TaskItem[]>(tasks);
  const [projectsState, setProjectsState] = React.useState<ProjectItem[]>(projects);
  const [selectedProject, setSelectedProject] = React.useState<string>("all");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [breakdownOpen, setBreakdownOpen] = React.useState(false);

  const [newTask, setNewTask] = React.useState({
    title: "",
    description: "",
    projectId: projects[0]?.id ?? "",
    priority: "MEDIUM" as TaskPriority,
    dueDate: "",
  });
  const [creating, setCreating] = React.useState(false);

  const [breakdown, setBreakdown] = React.useState({
    goal: "",
    projectId: projects[0]?.id ?? "",
    count: 5,
  });
  const [running, setRunning] = React.useState(false);

  const refresh = async () => {
    const params = new URLSearchParams({ workspaceId });
    if (selectedProject !== "all") params.set("projectId", selectedProject);
    const response = await fetch(`/api/tasks?${params}`);
    const data = await response.json();
    if (data?.tasks) setItems(data.tasks);
  };

  const visible =
    selectedProject === "all"
      ? items
      : items.filter((t) => t.projectId === selectedProject);

  const handleCreate = async () => {
    if (!newTask.title.trim() || !newTask.projectId) {
      toast.error("Title and project are required.");
      return;
    }
    setCreating(true);
    const response = await fetch(`/api/tasks?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTask.title,
        description: newTask.description || undefined,
        projectId: newTask.projectId,
        priority: newTask.priority,
        dueDate: newTask.dueDate || undefined,
      }),
    });
    const data = await response.json();
    setCreating(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not create task.");
      return;
    }
    toast.success("Task created.");
    setNewTask({ title: "", description: "", projectId: projects[0]?.id ?? "", priority: "MEDIUM", dueDate: "" });
    setCreateOpen(false);
    router.refresh();
    await refresh();
  };

  const handleMove = async (taskId: string, status: TaskStatus) => {
    const response = await fetch(`/api/tasks/${taskId}/move?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, order: 0 }),
    });
    if (!response.ok) {
      toast.error("Could not move task.");
      return;
    }
    setItems((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status } : t)),
    );
    toast.success("Task moved.");
  };

  const handleDelete = async (taskId: string) => {
    const response = await fetch(`/api/tasks/${taskId}?workspaceId=${workspaceId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      toast.error("Could not delete task.");
      return;
    }
    setItems((prev) => prev.filter((t) => t.id !== taskId));
    toast.success("Task deleted.");
    router.refresh();
  };

  const handleBreakdown = async () => {
    if (!breakdown.goal.trim() || !breakdown.projectId) {
      toast.error("Enter a goal and select a project.");
      return;
    }
    setRunning(true);
    const response = await fetch(`/api/ai/breakdown?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        goal: breakdown.goal,
        projectId: breakdown.projectId,
        count: breakdown.count,
      }),
    });
    const data = await response.json();
    setRunning(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Breakdown failed.");
      return;
    }
    toast.success(`${data.created} tasks created from your goal.`);
    setBreakdown({ goal: "", projectId: projects[0]?.id ?? "", count: 5 });
    setBreakdownOpen(false);
    router.refresh();
    await refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Task Board</h1>
          <p className="text-muted-foreground">
            Kanban-style orchestration across your projects.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All projects</option>
            {projectsState.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Dialog open={breakdownOpen} onOpenChange={setBreakdownOpen}>
            <DialogTrigger
              render={
                <Button variant="outline">
                  <Sparkles className="size-4" />
                  AI breakdown
                </Button>
              }
            >
              AI breakdown
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Break a goal into tasks</DialogTitle>
                <DialogDescription>
                  The AI will generate a set of tasks in the selected project.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="goal">Goal</Label>
                  <Textarea
                    id="goal"
                    value={breakdown.goal}
                    onChange={(e) => setBreakdown({ ...breakdown, goal: e.target.value })}
                    placeholder="Launch the new marketing site by end of quarter"
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="bp-project">Project</Label>
                    <select
                      id="bp-project"
                      value={breakdown.projectId}
                      onChange={(e) =>
                        setBreakdown({ ...breakdown, projectId: e.target.value })
                      }
                      className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {projectsState.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bp-count">Number of tasks</Label>
                    <Input
                      id="bp-count"
                      type="number"
                      min={1}
                      max={30}
                      value={breakdown.count}
                      onChange={(e) =>
                        setBreakdown({ ...breakdown, count: Number(e.target.value) || 1 })
                      }
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setBreakdownOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleBreakdown} disabled={running}>
                  {running ? "Generating…" : "Generate tasks"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger
              render={
                <Button>
                  <Plus className="size-4" />
                  New task
                </Button>
              }
            >
              New task
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create a task</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="t-title">Title</Label>
                  <Input
                    id="t-title"
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    placeholder="Design the landing page"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="t-desc">Description</Label>
                  <Textarea
                    id="t-desc"
                    value={newTask.description}
                    onChange={(e) =>
                      setNewTask({ ...newTask, description: e.target.value })
                    }
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="t-project">Project</Label>
                    <select
                      id="t-project"
                      value={newTask.projectId}
                      onChange={(e) =>
                        setNewTask({ ...newTask, projectId: e.target.value })
                      }
                      className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {projectsState.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="t-priority">Priority</Label>
                    <select
                      id="t-priority"
                      value={newTask.priority}
                      onChange={(e) =>
                        setNewTask({ ...newTask, priority: e.target.value as TaskPriority })
                      }
                      className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="t-due">Due date</Label>
                  <Input
                    id="t-due"
                    type="datetime-local"
                    value={newTask.dueDate}
                    onChange={(e) =>
                      setNewTask({ ...newTask, dueDate: e.target.value })
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={creating}>
                  {creating ? "Creating…" : "Create"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {projectsState.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Create a project first to add tasks.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {STATUSES.map((status) => {
            const columnTasks = visible.filter((t) => t.status === status);
            return (
              <Card key={status} className="flex flex-col">
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-sm">{status}</CardTitle>
                  <Badge variant="muted">{columnTasks.length}</Badge>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-2">
                  {columnTasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-lg border bg-background p-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-snug">
                          {task.title}
                        </p>
                        <button
                          onClick={() => handleDelete(task.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_STYLES[task.priority]}`}
                        >
                          {task.priority}
                        </span>
                        {task.aiGenerated && (
                          <Badge variant="secondary" className="gap-1 text-[10px]">
                            <Sparkles className="size-3" /> AI
                          </Badge>
                        )}
                        {task.dueDate && (
                          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Calendar className="size-3" />
                            {formatDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {task.assigneeName ? (
                            <span
                              className={`flex size-5 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-semibold text-white ${avatarGradient(
                                task.assigneeName,
                              )}`}
                            >
                              {initials(task.assigneeName)}
                            </span>
                          ) : (
                            <UserIcon className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        <select
                          value={task.status}
                          onChange={(e) =>
                            handleMove(task.id, e.target.value as TaskStatus)
                          }
                          className="h-7 rounded border border-input bg-background px-1.5 text-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                          aria-label="Move task"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {columnTasks.length === 0 && (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                      <GripVertical className="size-4" />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
