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
  Save,
  Sparkles,
  Wand2,
  FileText,
  Share2,
  Link2,
  Languages,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";

interface DocEditorProps {
  workspaceId: string;
  documentId: string;
  initialTitle: string;
  initialContent: string;
  version: number;
  isPublic: boolean;
  sharingSlug: string | null;
}

type AiAction = "rewrite" | "summarize" | "translate";

export function DocumentEditorClient({
  workspaceId,
  documentId,
  initialTitle,
  initialContent,
  version,
  isPublic,
  sharingSlug,
}: DocEditorProps) {
  const router = useRouter();
  const [title, setTitle] = React.useState(initialTitle);
  const [content, setContent] = React.useState(initialContent);
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [aiLoading, setAiLoading] = React.useState<AiAction | null>(null);
  const [rewriteOpen, setRewriteOpen] = React.useState(false);
  const [instruction, setInstruction] = React.useState("");
  const [style, setStyle] = React.useState("concise");
  const [currentVersion, setCurrentVersion] = React.useState(version);

  const markDirty = (value: string) => {
    setContent(value);
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const response = await fetch(
      `/api/documents/${documentId}/content?workspaceId=${workspaceId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, changeNote: "Edited in editor" }),
      },
    );
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not save document.");
      return;
    }
    setDirty(false);
    setCurrentVersion(data.document.version);
    toast.success(`Saved as version ${data.document.version}.`);
    router.refresh();
  };

  const runAi = async (
    action: AiAction,
    instructionText: string,
    chosenStyle: string,
  ) => {
    if (!content.trim()) {
      toast.error("The document is empty.");
      return;
    }
    setAiLoading(action);
    try {
      const response = await fetch(`/api/ai/rewrite?workspaceId=${workspaceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: instructionText,
          text: content,
          style: chosenStyle as "concise" | "detailed" | "professional" | "casual",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error?.message ?? "AI action failed.");
        return;
      }
      markDirty(data.text);
      toast.success(`${action} complete. Review and save.`);
    } catch {
      toast.error("The AI request failed.");
    } finally {
      setAiLoading(null);
    }
  };

  const handleRewrite = () => {
    runAi("rewrite", instruction || "Make this clearer and more professional.", style);
    setRewriteOpen(false);
    setInstruction("");
  };

  const handleSummarize = () =>
    runAi("summarize", "Summarize this document into key points.", "concise");
  const handleTranslate = () =>
    runAi("translate", "Translate this document naturally.", "professional");

  const handleShare = async () => {
    const response = await fetch(
      `/api/documents/${documentId}/share?workspaceId=${workspaceId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !isPublic }),
      },
    );
    const data = await response.json();
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not update sharing.");
      return;
    }
    toast.success(data.isPublic ? "Document is now public." : "Sharing disabled.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            className="h-9 w-full max-w-2xl text-lg font-semibold"
          />
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="muted">v{currentVersion}</Badge>
          {dirty && <Badge variant="warning">Unsaved</Badge>}
          <Button variant="outline" onClick={handleShare}>
            <Share2 className="size-4" />
            {isPublic ? "Unshare" : "Share"}
          </Button>
          <Button onClick={handleSave} disabled={saving || !dirty}>
            <Save className="size-4" />
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {isPublic && sharingSlug && (
        <Card>
          <CardContent className="flex items-center gap-2 py-3 text-sm">
            <Link2 className="size-4 text-muted-foreground" />
            <span className="text-muted-foreground">Public link:</span>
            <code className="rounded bg-muted px-2 py-0.5">
              /s/{sharingSlug}
            </code>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `${window.location.origin}/s/${sharingSlug}`,
                );
                toast.success("Link copied.");
              }}
            >
              Copy
            </Button>
          </CardContent>
        </Card>
      )}

      {/* AI writing actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" />
            AI writing tools
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Dialog open={rewriteOpen} onOpenChange={setRewriteOpen}>
            <DialogTrigger
              render={
                <Button variant="outline" disabled={aiLoading !== null}>
                  <Wand2 className="size-4" />
                  {aiLoading === "rewrite" ? "Rewriting…" : "Rewrite"}
                </Button>
              }
            >
              Rewrite
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rewrite with AI</DialogTitle>
                <DialogDescription>
                  Describe how you want the text rewritten.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="instruction">Instruction</Label>
                  <Textarea
                    id="instruction"
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    placeholder="Make it more concise and professional…"
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="style">Style</Label>
                  <select
                    id="style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <option value="concise">Concise</option>
                    <option value="detailed">Detailed</option>
                    <option value="professional">Professional</option>
                    <option value="casual">Casual</option>
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRewriteOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleRewrite} disabled={aiLoading !== null}>
                  Apply
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button
            variant="outline"
            onClick={handleSummarize}
            disabled={aiLoading !== null}
          >
            <FileText className="size-4" />
            {aiLoading === "summarize" ? "Summarizing…" : "Summarize"}
          </Button>
          <Button
            variant="outline"
            onClick={handleTranslate}
            disabled={aiLoading !== null}
          >
            <Languages className="size-4" />
            {aiLoading === "translate" ? "Translating…" : "Translate"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Content</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={content}
            onChange={(e) => markDirty(e.target.value)}
            className="min-h-[50vh] font-mono text-sm leading-relaxed"
            placeholder="Write in Markdown…"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Last saved {formatRelativeTime(new Date().toISOString())} · version{" "}
            {currentVersion}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
