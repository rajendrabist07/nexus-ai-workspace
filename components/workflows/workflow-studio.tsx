"use client";

import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Globe,
  Loader2,
  Lock,
  Play,
  Plus,
  Square,
  Trash2,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { createWorkflowAction } from "@/actions/workflow";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import {
  parseWorkflowSteps,
  type WorkflowStep,
} from "@/lib/validations/workflow";

interface WorkflowRunItem {
  id: string;
  status: string;
  input: string;
  outputsJson: string;
  creditsUsed: number;
  errorMessage: string | null;
  createdAt: string | Date;
}

interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  promptTemplate: string;
  stepsJson: string;
  isShared: boolean;
  runCount: number;
  runs?: WorkflowRunItem[];
}

interface LiveStepState {
  stepIndex: number;
  title: string;
  status: "pending" | "running" | "completed" | "failed";
  output?: string;
  engineLabel?: string;
  tokens?: number;
  durationMs?: number;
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
  const [liveSteps, setLiveSteps] = useState<LiveStepState[]>([]);
  const [finalOutput, setFinalOutput] = useState("");
  const [engineLabel, setEngineLabel] = useState("");
  const [running, setRunning] = useState(false);
  const [expandedRun, setExpandedRun] = useState<WorkflowRunItem | null>(null);
  const [loadingRunId, setLoadingRunId] = useState<string | null>(null);
  const [copiedStepIdx, setCopiedStepIdx] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isShared, setIsShared] = useState(true);
  const [steps, setSteps] = useState<WorkflowStep[]>([
    {
      title: "Extract Key Findings",
      instruction:
        "Analyze the following input and extract key technical requirements and risks:\n\n{{input}}",
    },
    {
      title: "Generate Action Plan",
      instruction:
        "Convert the previous findings into a prioritized 4-item execution checklist:\n\n{{input}}",
    },
  ]);
  const [creating, setCreating] = useState(false);

  const selected = workflows.find((w) => w.id === selectedId) ?? null;
  const selectedSteps = selected
    ? parseWorkflowSteps(selected.stepsJson, selected.promptTemplate)
    : [];

  function addStep() {
    if (steps.length >= 8) return;
    setSteps((prev) => [
      ...prev,
      {
        title: `Step ${prev.length + 1}`,
        instruction: "Refine the previous step output:\n\n{{input}}",
      },
    ]);
  }

  function removeStep(idx: number) {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createWorkflowAction({
        workspaceId,
        name,
        description,
        promptTemplate: steps[0]?.instruction ?? "Process:\n{{input}}",
        steps,
        isShared,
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

  async function openRunDrawer(runId: string) {
    if (expandedRun?.id === runId) {
      setExpandedRun(null);
      return;
    }
    setLoadingRunId(runId);
    try {
      const res = await fetch(
        `/api/workflows/run?workspaceId=${encodeURIComponent(workspaceId)}&runId=${encodeURIComponent(runId)}`,
      );
      const json = (await res.json()) as {
        success?: boolean;
        data?: WorkflowRunItem;
        message?: string;
      };
      if (!res.ok || !json.success || !json.data) {
        toast.error(json.message ?? "Failed to load workflow run details");
        return;
      }
      setExpandedRun(json.data);
    } catch {
      toast.error("Failed to load workflow run details");
    } finally {
      setLoadingRunId(null);
    }
  }

  async function copyStepOutput(idx: number, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedStepIdx(idx);
    setTimeout(() => setCopiedStepIdx(null), 1500);
  }

  function stopRun() {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  }

  async function handleRun(e: FormEvent) {
    e.preventDefault();
    if (!selected || !runInput.trim() || running) return;

    const initialLive: LiveStepState[] = selectedSteps.map((s, idx) => ({
      stepIndex: idx,
      title: s.title,
      status: "pending",
    }));
    setLiveSteps(initialLive);
    setFinalOutput("");
    setEngineLabel("");
    setRunning(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/workflows/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          workspaceId,
          workflowId: selected.id,
          input: runInput,
        }),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(err.message ?? "Workflow execution failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Streaming body unavailable");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          let evt: {
            type: string;
            stepIndex?: number;
            title?: string;
            output?: string;
            tokens?: number;
            engineLabel?: string;
            finalOutput?: string;
            message?: string;
          };
          try {
            evt = JSON.parse(trimmed) as typeof evt;
          } catch {
            continue;
          }

          if (evt.type === "step_start" && typeof evt.stepIndex === "number") {
            setLiveSteps((prev) =>
              prev.map((s) =>
                s.stepIndex === evt.stepIndex ? { ...s, status: "running" } : s,
              ),
            );
          } else if (
            evt.type === "step_done" &&
            typeof evt.stepIndex === "number"
          ) {
            setLiveSteps((prev) =>
              prev.map((s) =>
                s.stepIndex === evt.stepIndex
                  ? {
                      ...s,
                      status: "completed",
                      output: evt.output,
                      tokens: evt.tokens,
                      engineLabel: evt.engineLabel,
                    }
                  : s,
              ),
            );
          } else if (evt.type === "done") {
            setFinalOutput(evt.finalOutput ?? "");
            setEngineLabel(evt.engineLabel ?? "Deterministic demo engine");
            setWorkflows((prev) =>
              prev.map((w) =>
                w.id === selected.id ? { ...w, runCount: w.runCount + 1 } : w,
              ),
            );
            toast.success("Workflow completed");
            router.refresh();
          } else if (evt.type === "error") {
            setLiveSteps((prev) =>
              prev.map((s) =>
                s.status === "running" ? { ...s, status: "failed" } : s,
              ),
            );
            throw new Error(evt.message ?? "Workflow failed");
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.info("Workflow execution stopped");
      } else {
        toast.error(
          error instanceof Error ? error.message : "Workflow execution failed",
        );
      }
    } finally {
      abortRef.current = null;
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
                    setLiveSteps([]);
                    setFinalOutput("");
                  }}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    wf.id === selectedId
                      ? "border-indigo-500/50 bg-indigo-500/10"
                      : "border-border hover:bg-accent"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      {wf.isShared ? (
                        <Globe className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Lock className="text-muted-foreground h-3 w-3" />
                      )}
                      {wf.name}
                    </span>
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
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Create Multi-Step Chain</h2>
            <label className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={isShared}
                onChange={(e) => setIsShared(e.target.checked)}
              />
              <span>Shared</span>
            </label>
          </div>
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-[11px] font-semibold uppercase">
                Steps ({steps.length})
              </span>
              <button
                type="button"
                onClick={addStep}
                className="text-xs font-medium text-indigo-400 hover:underline"
              >
                + Add Step
              </button>
            </div>
            {steps.map((step, idx) => (
              <div
                key={idx}
                className="border-border bg-secondary/30 space-y-1.5 rounded-lg border p-2.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    value={step.title}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, title: e.target.value } : s,
                        ),
                      )
                    }
                    required
                    placeholder={`Step ${idx + 1} title`}
                    className="border-input bg-background flex-1 rounded border px-2 py-1 text-xs font-medium outline-none"
                  />
                  {steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      aria-label="Remove step"
                      className="text-muted-foreground hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <textarea
                  value={step.instruction}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, instruction: e.target.value } : s,
                      ),
                    )
                  }
                  rows={2}
                  required
                  placeholder="Instruction ({{input}} receives previous output)"
                  className="border-input bg-background w-full rounded border p-2 font-mono text-[11px] outline-none"
                />
              </div>
            ))}
          </div>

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

      <div className="bg-card border-border space-y-6 rounded-xl border p-6 lg:col-span-2">
        {!selected ? (
          <div className="py-20 text-center">
            <Workflow className="text-muted-foreground mx-auto h-10 w-10" />
            <p className="mt-3 text-sm font-medium">
              Select or create a workflow to run
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{selected.name}</h2>
                <p className="text-muted-foreground text-xs">
                  {selected.description}
                </p>
              </div>
              <span className="border-border rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
                {selectedSteps.length} sequential step
                {selectedSteps.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedSteps.map((s, idx) => (
                <span
                  key={idx}
                  className="border-border bg-secondary/40 rounded-md border px-2.5 py-1 text-[11px] font-medium"
                >
                  {idx + 1}. {s.title}
                </span>
              ))}
            </div>

            <form onSubmit={handleRun} className="space-y-3">
              <textarea
                value={runInput}
                onChange={(e) => setRunInput(e.target.value)}
                rows={5}
                required
                placeholder="Paste meeting notes, bug report, or raw context..."
                className="border-input bg-background w-full rounded-xl border p-3.5 text-sm outline-none"
              />
              <div className="flex items-center gap-2">
                {running ? (
                  <button
                    type="button"
                    onClick={stopRun}
                    className="bg-destructive text-destructive-foreground inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Execution</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="bg-brand text-brand-foreground inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
                  >
                    <Play className="h-4 w-4" />
                    <span>Run {selectedSteps.length}-Step Chain</span>
                  </button>
                )}
              </div>
            </form>

            {liveSteps.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-muted-foreground text-xs font-semibold uppercase">
                  Live Step Execution
                </p>
                {liveSteps.map((st) => (
                  <div
                    key={st.stepIndex}
                    className="border-border bg-secondary/30 rounded-lg border p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold">
                        {st.status === "running" && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                        )}
                        {st.status === "completed" && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        {st.status === "failed" && (
                          <XCircle className="h-3.5 w-3.5 text-red-400" />
                        )}
                        {st.status === "pending" && (
                          <Clock className="text-muted-foreground h-3.5 w-3.5" />
                        )}
                        Step {st.stepIndex + 1}: {st.title}
                      </span>
                      {st.engineLabel && (
                        <span className="text-muted-foreground font-mono text-[10px]">
                          {st.engineLabel}
                          {st.tokens ? ` • ${st.tokens} tok` : ""}
                        </span>
                      )}
                    </div>
                    {st.output && (
                      <div className="border-border/60 mt-2 border-t pt-2 text-xs">
                        <MarkdownRenderer content={st.output} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {finalOutput && (
              <div className="bg-secondary/50 border-border rounded-xl border p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-indigo-400">
                    Final Chain Output
                  </p>
                  <span className="text-muted-foreground font-mono text-[10px]">
                    {engineLabel}
                  </span>
                </div>
                <MarkdownRenderer content={finalOutput} />
              </div>
            )}

            {selected.runs && selected.runs.length > 0 && (
              <div className="border-border space-y-2 border-t pt-4">
                <h3 className="text-muted-foreground text-xs font-semibold uppercase">
                  Recent Run History
                </h3>
                <div className="space-y-2">
                  {selected.runs.map((run) => {
                    const isOpen = expandedRun?.id === run.id;
                    let parsedSteps: Array<{
                      stepIndex: number;
                      title: string;
                      status: string;
                      output: string;
                      tokens?: number;
                      durationMs?: number;
                    }> = [];
                    if (isOpen && expandedRun) {
                      try {
                        const raw = JSON.parse(expandedRun.outputsJson) as unknown;
                        if (Array.isArray(raw)) parsedSteps = raw;
                      } catch {
                        parsedSteps = [];
                      }
                    }

                    return (
                      <div
                        key={run.id}
                        className="border-border bg-secondary/20 rounded-lg border"
                      >
                        <button
                          type="button"
                          onClick={() => void openRunDrawer(run.id)}
                          aria-expanded={isOpen}
                          className="hover:bg-accent/50 flex w-full items-center justify-between px-3 py-2.5 text-left text-xs transition"
                        >
                          <div className="min-w-0 flex-1 pr-3">
                            <p className="truncate font-medium">{run.input}</p>
                            {run.errorMessage && (
                              <p className="text-destructive text-[11px]">
                                {run.errorMessage}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                            {loadingRunId === run.id && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            <span
                              className={
                                run.status === "COMPLETED"
                                  ? "text-success"
                                  : run.status === "FAILED"
                                    ? "text-destructive"
                                    : "text-warn"
                              }
                            >
                              {run.status}
                            </span>
                            <span className="text-muted-foreground">
                              {run.creditsUsed} cr
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </div>
                        </button>

                        {isOpen && expandedRun && (
                          <div className="border-border bg-background space-y-3 border-t p-3 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground font-mono text-[11px]">
                                Run {expandedRun.id} • {expandedRun.creditsUsed} credits
                              </span>
                              <button
                                type="button"
                                onClick={() => setExpandedRun(null)}
                                aria-label="Close run details"
                                className="hover:bg-accent rounded p-1"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="border-border bg-secondary/40 rounded-md border p-2.5">
                              <p className="text-muted-foreground mb-1 text-[10px] font-semibold uppercase">
                                Initial Input
                              </p>
                              <pre className="max-h-28 overflow-auto font-mono text-[11px] whitespace-pre-wrap">
                                {expandedRun.input}
                              </pre>
                            </div>

                            {parsedSteps.length === 0 ? (
                              <p className="text-muted-foreground text-[11px]">
                                No step outputs recorded for this run.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {parsedSteps.map((step) => (
                                  <div
                                    key={step.stepIndex}
                                    className="border-border bg-secondary/30 rounded-md border p-2.5"
                                  >
                                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold">
                                        Step {step.stepIndex + 1}: {step.title}
                                      </span>
                                      <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                                        <span className="text-success">
                                          {step.status}
                                        </span>
                                        {typeof step.durationMs === "number" && (
                                          <span className="text-muted-foreground">
                                            {step.durationMs}ms
                                          </span>
                                        )}
                                        {typeof step.tokens === "number" && (
                                          <span className="text-muted-foreground">
                                            {step.tokens} tok
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void copyStepOutput(
                                              step.stepIndex,
                                              step.output,
                                            )
                                          }
                                          className="border-border hover:bg-accent inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px]"
                                        >
                                          {copiedStepIdx === step.stepIndex ? (
                                            <>
                                              <Check className="text-success h-2.5 w-2.5" />
                                              <span>Copied</span>
                                            </>
                                          ) : (
                                            <>
                                              <Copy className="h-2.5 w-2.5" />
                                              <span>Copy</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                    <pre className="bg-background border-border max-h-48 overflow-auto rounded border p-2 font-mono text-[11px] whitespace-pre-wrap">
                                      {step.output}
                                    </pre>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
