"use client";

import * as React from "react";
import Link from "next/link";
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
import { Plus, FolderKanban, Trash2, ArrowUpRight, ListChecks } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import type { ProjectStatus } from "@prisma/client";

interface ProjectItem {
  id: string;
  name: string;
  description: string | null;
  color: string;
  status: ProjectStatus;
  taskCount: number;
  updatedAt: string;
}

const COLORS = ["#6366f1", "#0ea5e9", "#22c55e", "#f59e0b", "#ec4899", "#8b5cf6"];

export function ProjectsClient({
  workspaceId,
  projects,
}: {
  workspaceId: string;
  projects: ProjectItem[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<ProjectItem[]>(projects);
  const [open, setOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    color: COLORS[0]!,
    status: "PLANNED" as ProjectStatus,
  });

  const handleCreate = async () => {
    if (form.name.trim().length < 1) {
      toast.error("Enter a project name.");
      return;
    }
    setCreating(true);
    const response = await fetch(`/api/projects?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    setCreating(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not create project.");
      return;
    }
    toast.success("Project created.");
    setForm({ name: "", description: "", color: COLORS[0]!, status: "PLANNED" });
    setOpen(false);
    router.refresh();
    setItems((prev) => [
      {
        id: data.project.id,
        name: data.project.name,
        description: data.project.description,
        color: data.project.color,
        status: data.project.status,
        taskCount: 0,
        updatedAt: data.project.updatedAt,
      },
      ...prev,
    ]);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this project and its tasks?")) return;
    const response = await fetch(
      `/api/projects/${id}?workspaceId=${workspaceId}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      toast.error("Could not delete project.");
      return;
    }
    toast.success("Project deleted.");
    setItems((prev) => prev.filter((p) => p.id !== id));
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground">
            Plan and track initiatives across your workspace.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            render={
              <Button>
                <Plus className="size-4" />
                New project
              </Button>
            }
          >
            New project
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a project</DialogTitle>
              <DialogDescription>
                Group related tasks under a single initiative.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="p-name">Name</Label>
                <Input
                  id="p-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Website relaunch"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-desc">Description</Label>
                <Textarea
                  id="p-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setForm({ ...form, color })}
                      className={`size-8 rounded-full ring-2 ring-offset-2 transition ${
                        form.color === color ? "ring-foreground" : "ring-transparent"
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Color ${color}`}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-status">Status</Label>
                <select
                  id="p-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as ProjectStatus })
                  }
                  className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="PLANNED">Planned</option>
                  <option value="ACTIVE">Active</option>
                  <option value="ON_HOLD">On hold</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? "Creating…" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FolderKanban className="size-8 text-muted-foreground" />
            <h3 className="mt-3 font-medium">No projects yet</h3>
            <p className="text-sm text-muted-foreground">
              Create a project to organize your work.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((project) => (
            <Card key={project.id} className="overflow-hidden">
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: project.color }}
              />
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <FolderKanban className="size-4 text-muted-foreground" />
                  <Link href={`/projects/${project.id}`} className="hover:underline">
                    {project.name}
                  </Link>
                </CardTitle>
                <button
                  onClick={() => handleDelete(project.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {project.description || "No description."}
                </p>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{project.status}</Badge>
                  <Badge variant="muted" className="gap-1">
                    <ListChecks className="size-3" />
                    {project.taskCount} tasks
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {formatRelativeTime(project.updatedAt)}
                  </span>
                  <Link
                    href={`/projects/${project.id}`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open <ArrowUpRight className="inline size-3" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
