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
  Workflow,
  Trash2,
  Play,
  X,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";

interface WorkflowStep {
  name: string;
  prompt: string;
  type: string;
}

interface WorkflowItem {
  id: string;
  name: string;
  description: string | null;
  steps: WorkflowStep[];
  isShared: boolean;
  lastRunAt: string | null;
  updatedAt: string;
}

export function WorkflowsClient({
  workspaceId,
  workflows,
}: {
  workspaceId: string;
  workflows: WorkflowItem[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<WorkflowItem[]>(workflows);
  const [open, setOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    steps: [{ name: "Step 1", prompt: "", type: "prompt" }],
  });

  const [runTarget, setRunTarget] = React.useState<WorkflowItem | null>(null);
  const [runInput, setRunInput] = React.useState("");
  const [running, setRunning] = React.useState(false);
  const [outputs, setOutputs] = React.useState<
    Array<{ name: string; output: string }>
  >([]);

  const handleCreate = async () => {
    if (form.name.trim().length < 1) {
      toast.error("Enter a workflow name.");
      return;
    }
    const steps = form.steps.filter((s) => s.name.trim() && s.prompt.trim());
    if (steps.length === 0) {
      toast.error("Add at least one complete step.");
      return;
    }
    setCreating(true);
    const response = await fetch(`/api/workflows?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.name, description: form.description, steps }),
    });
    const data = await response.json();
    setCreating(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not create workflow.");
      return;
    }
    toast.success("Workflow saved.");
    setForm({ name: "", description: "", steps: [{ name: "Step 1", prompt: "", type: "prompt" }] });
    setOpen(false);
    router.refresh();
    setItems((prev) => [
      {
        id: data.workflow.id,
        name: data.workflow.name,
        description: data.workflow.description,
        steps: data.workflow.steps as WorkflowStep[],
        isShared: data.workflow.isShared,
        lastRunAt: data.workflow.lastRunAt,
        updatedAt: data.workflow.updatedAt,
      },
      ...prev,
    ]);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this workflow?")) return;
    const response = await fetch(
      `/api/workflows/${id}?workspaceId=${workspaceId}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      toast.error("Could not delete workflow.");
      return;
    }
    toast.success("Workflow deleted.");
    setItems((prev) => prev.filter((w) => w.id !== id));
    router.refresh();
  };

  const handleRun = async () => {
    if (!runTarget) return;
    setRunning(true);
    setOutputs([]);
    const response = await fetch(
      `/api/workflows/${runTarget.id}/run?workspaceId=${workspaceId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowId: runTarget.id, input: runInput }),
      },
    );
    const data = await response.json();
    setRunning(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Workflow run failed.");
      return;
    }
    setOutputs(data.outputs);
    toast.success("Workflow run completed.");
    setItems((prev) =>
      prev.map((w) =>
        w.id === runTarget.id
          ? { ...w, lastRunAt: new Date().toISOString() }
          : w,
      ),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Workflow Studio</h1>
          <p className="text-muted-foreground">
            Reusable, chained prompt automations.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            render={
              <Button>
                <Plus className="size-4" />
                New workflow
              </Button>
            }
          >
            New workflow
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] overflow-auto">
            <DialogHeader>
              <DialogTitle>Create a workflow</DialogTitle>
              <DialogDescription>
                Chain multiple prompt steps that run in sequence.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="wf-name">Name</Label>
                <Input
                  id="wf-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Content pipeline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wf-desc">Description</Label>
                <Textarea
                  id="wf-desc"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Steps</Label>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setForm({
                        ...form,
                        steps: [
                          ...form.steps,
                          { name: `Step ${form.steps.length + 1}`, prompt: "", type: "prompt" },
                        ],
                      })
                    }
                  >
                    <Plus className="size-3.5" />
                    Add step
                  </Button>
                </div>
                <div className="space-y-2">
                  {form.steps.map((step, index) => (
                    <div key={index} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          Step {index + 1}
                        </span>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={() =>
                            setForm({
                              ...form,
                              steps: form.steps.filter((_, i) => i !== index),
                            })
                          }
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                      <Input
                        className="mt-2"
                        value={step.name}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            steps: form.steps.map((s, i) =>
                              i === index ? { ...s, name: e.target.value } : s,
                            ),
                          })
                        }
                        placeholder="Step name"
                      />
                      <Textarea
                        className="mt-2"
                        value={step.prompt}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            steps: form.steps.map((s, i) =>
                              i === index ? { ...s, prompt: e.target.value } : s,
                            ),
                          })
                        }
                        placeholder="Prompt for this step…"
                        rows={2}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? "Saving…" : "Save workflow"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Workflow className="size-8 text-muted-foreground" />
            <h3 className="mt-3 font-medium">No workflows yet</h3>
            <p className="text-sm text-muted-foreground">
              Create a workflow to automate repetitive prompt chains.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((workflow) => (
            <Card key={workflow.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <Workflow className="size-4 text-muted-foreground" />
                  {workflow.name}
                </CardTitle>
                <button
                  onClick={() => handleDelete(workflow.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {workflow.description || "No description."}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="muted">{workflow.steps.length} steps</Badge>
                  {workflow.isShared && <Badge variant="success">Shared</Badge>}
                  {workflow.lastRunAt && (
                    <Badge variant="secondary">
                      Last run {formatRelativeTime(workflow.lastRunAt)}
                    </Badge>
                  )}
                </div>
                <Dialog
                  open={runTarget?.id === workflow.id}
                  onOpenChange={(o) => {
                    if (!o) setRunTarget(null);
                  }}
                >
                  <DialogTrigger
                    render={
                      <Button size="sm" className="w-full">
                        <Play className="size-3.5" />
                        Run
                      </Button>
                    }
                  >
                    Run
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Run “{workflow.name}”</DialogTitle>
                      <DialogDescription>
                        Provide input that flows through each step.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <Textarea
                        value={runInput}
                        onChange={(e) => setRunInput(e.target.value)}
                        placeholder="Input for the workflow…"
                        rows={4}
                      />
                      {outputs.length > 0 && (
                        <div className="space-y-3">
                          <Label>Outputs</Label>
                          {outputs.map((out, i) => (
                            <div key={i} className="rounded-lg border p-3">
                              <p className="mb-1 text-xs font-medium">{out.name}</p>
                              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                                {out.output}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setRunTarget(null)}>
                        Close
                      </Button>
                      <Button onClick={handleRun} disabled={running}>
                        {running ? "Running…" : "Run workflow"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
