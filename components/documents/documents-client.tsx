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
import {
  FileText,
  Plus,
  Trash2,
  Share2,
  Link2,
  ExternalLink,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";

interface DocItem {
  id: string;
  title: string;
  parentId: string | null;
  isPublic: boolean;
  sharingSlug: string | null;
  tags: string[];
  version: number;
  updatedAt: string;
}

export function DocumentsClient({
  workspaceId,
  documents,
}: {
  workspaceId: string;
  documents: DocItem[];
}) {
  const router = useRouter();
  const [docs, setDocs] = React.useState<DocItem[]>(documents);
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const refresh = async () => {
    const response = await fetch(`/api/documents?workspaceId=${workspaceId}`);
    const data = await response.json();
    if (data?.documents) setDocs(data.documents);
  };

  const handleCreate = async () => {
    if (title.trim().length < 1) {
      toast.error("Enter a title.");
      return;
    }
    setCreating(true);
    const response = await fetch(`/api/documents?workspaceId=${workspaceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), content }),
    });
    const data = await response.json();
    setCreating(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not create document.");
      return;
    }
    toast.success("Document created.");
    setTitle("");
    setContent("");
    setOpen(false);
    router.refresh();
    await refresh();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this document? This cannot be undone.")) return;
    const response = await fetch(
      `/api/documents/${id}?workspaceId=${workspaceId}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      toast.error("Could not delete document.");
      return;
    }
    toast.success("Document deleted.");
    setDocs((prev) => prev.filter((d) => d.id !== id));
    router.refresh();
  };

  const handleShare = async (doc: DocItem) => {
    const response = await fetch(
      `/api/documents/${doc.id}/share?workspaceId=${workspaceId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !doc.isPublic }),
      },
    );
    const data = await response.json();
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not update sharing.");
      return;
    }
    toast.success(data.isPublic ? "Document is now public." : "Public sharing disabled.");
    setDocs((prev) =>
      prev.map((d) =>
        d.id === doc.id
          ? { ...d, isPublic: data.isPublic, sharingSlug: data.sharingSlug }
          : d,
      ),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Smart Docs</h1>
          <p className="text-muted-foreground">
            A hierarchical knowledge base for your workspace.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            render={
              <Button>
                <Plus className="size-4" />
                New document
              </Button>
            }
          >
            New document
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a document</DialogTitle>
              <DialogDescription>
                Add a new page to your workspace knowledge base.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="doc-title">Title</Label>
                <Input
                  id="doc-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Q3 launch plan"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="doc-content">Content (Markdown)</Label>
                <Textarea
                  id="doc-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Start writing…"
                  rows={8}
                />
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

      {docs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileText className="size-8 text-muted-foreground" />
            <h3 className="mt-3 font-medium">No documents yet</h3>
            <p className="text-sm text-muted-foreground">
              Create your first document to build your knowledge base.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {docs.map((doc) => (
            <Card key={doc.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="size-4 text-muted-foreground" />
                  <Link
                    href={`/documents/${doc.id}`}
                    className="hover:underline"
                  >
                    {doc.title}
                  </Link>
                </CardTitle>
                <Badge variant="muted">v{doc.version}</Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatRelativeTime(doc.updatedAt)}</span>
                  {doc.isPublic && (
                    <Badge variant="success" className="gap-1">
                      <Share2 className="size-3" /> Public
                    </Badge>
                  )}
                </div>
                {doc.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {doc.tags.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/documents/${doc.id}`)}
                  >
                    <ExternalLink className="size-3.5" />
                    Open
                  </Button>
                  {doc.isPublic && doc.sharingSlug && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `${window.location.origin}/s/${doc.sharingSlug}`,
                        );
                        toast.success("Share link copied.");
                      }}
                    >
                      <Link2 className="size-3.5" />
                      Copy link
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleShare(doc)}
                  >
                    <Share2 className="size-3.5" />
                    {doc.isPublic ? "Unshare" : "Share"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(doc.id)}
                    className="ml-auto text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
