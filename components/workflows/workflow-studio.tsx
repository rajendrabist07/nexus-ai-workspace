"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play, Plus, Workflow } from "lucide-react";
import { toast } from "sonner";
import { createWorkflowAction, runWorkflowAction } from "@/actions/workflow";

interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  promptTemplate: string;
  runCount: number;
}

export function WorkflowStudio({
  workspaceId,
  initialWorkflows,
}: {
  workspaceId: string;
  initialWorkflows: WorkflowItem[];
}) {
  const router = useRouter();
  const [workflows, setWorkflows] = useState<WorkflowItem[]>(initialWorkflows);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialWorkflows[0]?.id ?? null,
  );
  const [runInput, setRunInput] = useState("");
  const [output, setOutput] = useState("");
  const [running, setRunning] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [promptTemplate, setPromptTemplate] = useState(
    "Convert the following notes into a PRD summary and 3 action items:\n\n{{input}}",
  );
  const [creating, setCreating] = useState(false);

  const selected = workflows.find((w) => w.id === selectedId) ?? null;

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createWorkflowAction({
        workspaceId,
        name,
        description,
        promptTemplate,
        steps: ["Analyze input", "Synthesize structured output"],
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to create workflow");
        return;
      }
      const created = res.data as WorkflowItem;
      setWorkflows((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setName("");
      setDescription("");
      toast.success("Workflow saved");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleRun(e: FormEvent) {
    e.preventDefault();
    if (!selected || !runInput.trim()) return;
    setRunning(true);
    try {
      const res = await runWorkflowAction({
        workspaceId,
        workflowId: selected.id,
        input: runInput,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Workflow execution failed");
        return;
      }
      setOutput((res.data as { content: string }).content);
      setWorkflows((prev) =>
        prev.map((w) =>
          w.id === selected.id ? { ...w, runCount: w.runCount + 1 } : w,
        ),
      );
      toast.success("Workflow executed");
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-1">
        <div className="bg-card border-border rounded-xl border p-4">
          <h2 className="mb-3 text-sm font-semibold">Saved Workflows</h2>
          <div className="space-y-2">
            {workflows.length === 0 ? (
              <p className="text-muted-foreground text-xs">
                No workflows created yet.
              </p>
            ) : (
              workflows.map((wf) => (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(wf.id);
                    setOutput("");
                  }}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    wf.id === selectedId
                      ? "border-indigo-500/50 bg-indigo-500/10"
                      : "border-border hover:bg-accent"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{wf.name}</span>
                    <span className="text-muted-foreground font-mono text-[10px]">
                      {wf.runCount} runs
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-1 line-clamp-2 text-[11px]">
                    {wf.description}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        <form
          onSubmit={handleCreate}
          className="bg-card border-border space-y-3 rounded-xl border p-4"
        >
          <h2 className="text-sm font-semibold">Create Workflow Template</h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="e.g. Sprint Retro -> Action Plan"
            className="border-input bg-background w-full rounded-lg border px-3 py-2 text-xs outline-none"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            placeholder="Short description..."
            className="border-input bg-background w-full rounded-lg border px-3 py-2 text-xs outline-none"
          />
          <textarea
            value={promptTemplate}
            onChange={(e) => setPromptTemplate(e.target.value)}
            rows={4}
            required
            className="border-input bg-background w-full rounded-lg border p-2.5 font-mono text-xs outline-none"
          />
          <button
            type="submit"
            disabled={creating}
            className="bg-primary text-primary-foreground flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{creating ? "Saving..." : "Save Workflow"}</span>
          </button>
        </form>
      </div>

      <div className="bg-card border-border rounded-xl border p-6 lg:col-span-2">
        {!selected ? (
          <div className="py-20 text-center">
            <Workflow className="text-muted-foreground mx-auto h-10 w-10" />
            <p className="mt-3 text-sm font-medium">
              Select or create a workflow to run
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">{selected.name}</h2>
              <p className="text-muted-foreground text-xs">
                {selected.description}
              </p>
            </div>

            <form onSubmit={handleRun} className="space-y-3">
              <textarea
                value={runInput}
                onChange={(e) => setRunInput(e.target.value)}
                rows={6}
                required
                placeholder="Paste meeting notes, bug report, or raw context..."
                className="border-input bg-background w-full rounded-xl border p-3.5 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={running}
                className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>{running ? "Executing..." : "Run Workflow"}</span>
              </button>
            </form>

            {output && (
              <div className="bg-secondary/50 border-border rounded-xl border p-4">
                <p className="mb-2 text-xs font-semibold text-indigo-400">
                  Workflow Output
                </p>
                <pre className="font-sans text-xs leading-relaxed whitespace-pre-wrap">
                  {output}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
