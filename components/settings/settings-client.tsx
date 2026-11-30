"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Save, Trash2, ShieldAlert } from "lucide-react";
import { ROLE_LABELS } from "@/constants/roles";

interface SettingsClientProps {
  workspaceId: string;
  name: string;
  slug: string;
  description: string | null;
  role: string;
  canManage: boolean;
  canDelete: boolean;
}

export function SettingsClient({
  workspaceId,
  name,
  slug,
  description,
  role,
  canManage,
  canDelete,
}: SettingsClientProps) {
  const router = useRouter();
  const [form, setForm] = React.useState({
    name,
    slug,
    description: description ?? "",
  });
  const [saving, setSaving] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);

  const mark = (value: string, field: keyof typeof form) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const response = await fetch(`/api/workspaces/${workspaceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not save settings.");
      return;
    }
    toast.success("Workspace updated.");
    setDirty(false);
    router.refresh();
  };

  const handleDelete = async () => {
    if (!confirm("Delete this workspace permanently? This cannot be undone.")) return;
    const response = await fetch(`/api/workspaces/${workspaceId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      toast.error(data.error?.message ?? "Could not delete workspace.");
      return;
    }
    toast.success("Workspace deleted.");
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your workspace details and preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspace details</CardTitle>
          <CardDescription>
            Your role: <span className="font-medium">{ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="s-name">Name</Label>
            <Input
              id="s-name"
              value={form.name}
              disabled={!canManage}
              onChange={(e) => mark(e.target.value, "name")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="s-slug">Slug</Label>
            <Input
              id="s-slug"
              value={form.slug}
              disabled={!canManage}
              onChange={(e) => mark(e.target.value, "slug")}
            />
            <p className="text-xs text-muted-foreground">
              Lowercase alphanumeric with hyphens.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="s-desc">Description</Label>
            <Textarea
              id="s-desc"
              value={form.description}
              disabled={!canManage}
              onChange={(e) => mark(e.target.value, "description")}
              rows={3}
            />
          </div>
          {canManage && (
            <Button onClick={handleSave} disabled={saving || !dirty}>
              <Save className="size-4" />
              {saving ? "Saving…" : "Save changes"}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <ShieldAlert className="size-4" />
            Danger zone
          </CardTitle>
          <CardDescription>
            Deleting a workspace removes all of its data permanently.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {canDelete ? (
            <Dialog>
              <DialogTrigger
                render={
                  <Button variant="destructive">
                    <Trash2 className="size-4" />
                    Delete workspace
                  </Button>
                }
              >
                Delete workspace
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete workspace?</DialogTitle>
                  <DialogDescription>
                    This will permanently delete the workspace and all of its
                    documents, tasks, projects and AI data.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => {}}>
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={handleDelete}>
                    Delete permanently
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : (
            <Badge variant="muted">Only the workspace owner can delete.</Badge>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
