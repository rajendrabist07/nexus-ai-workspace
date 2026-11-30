"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Users,
  Plus,
  Trash2,
  Crown,
} from "lucide-react";
import { initials, avatarGradient } from "@/lib/utils";
import { ROLE_LABELS, WORKSPACE_ROLES, type WorkspaceRole } from "@/constants/roles";

interface Member {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: WorkspaceRole;
  status: string;
  joinedAt: string | null;
  isOwner: boolean;
}

export function TeamClient({
  workspaceId,
  members,
  canManage,
}: {
  workspaceId: string;
  members: Member[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<Member[]>(members);
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<WorkspaceRole>("MEMBER");
  const [inviting, setInviting] = React.useState(false);

  const refresh = async () => {
    const response = await fetch(`/api/workspaces/${workspaceId}/members`);
    const data = await response.json();
    if (data?.members) {
      setItems(
        data.members.map((m: Member) => ({
          ...m,
          isOwner: m.role === "OWNER",
        })),
      );
    }
  };

  const handleInvite = async () => {
    if (!email.trim()) {
      toast.error("Enter an email address.");
      return;
    }
    setInviting(true);
    const response = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), role }),
    });
    const data = await response.json();
    setInviting(false);
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not invite member.");
      return;
    }
    toast.success(
      data.member.status === "PENDING" ? "Invitation sent." : "Member added.",
    );
    setEmail("");
    setRole("MEMBER");
    setOpen(false);
    router.refresh();
    await refresh();
  };

  const handleRole = async (memberId: string, newRole: WorkspaceRole) => {
    const response = await fetch(
      `/api/workspaces/${workspaceId}/members/${memberId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      },
    );
    const data = await response.json();
    if (!response.ok) {
      toast.error(data.error?.message ?? "Could not update role.");
      return;
    }
    toast.success("Role updated.");
    setItems((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m)),
    );
    router.refresh();
  };

  const handleRemove = async (memberId: string) => {
    if (!confirm("Remove this member from the workspace?")) return;
    const response = await fetch(
      `/api/workspaces/${workspaceId}/members/${memberId}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      toast.error("Could not remove member.");
      return;
    }
    toast.success("Member removed.");
    setItems((prev) => prev.filter((m) => m.id !== memberId));
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-muted-foreground">
            Members, roles and invitations.
          </p>
        </div>
        {canManage && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              render={
                <Button>
                  <Plus className="size-4" />
                  Invite member
                </Button>
              }
            >
              Invite member
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite a member</DialogTitle>
                <DialogDescription>
                  Add an existing user or send a pending invitation by email.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="m-email">Email</Label>
                  <Input
                    id="m-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="colleague@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="m-role">Role</Label>
                  <select
                    id="m-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                    className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {WORKSPACE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleInvite} disabled={inviting}>
                  {inviting ? "Sending…" : "Invite"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4" />
            Members ({items.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {items.map((member) => (
              <li key={member.id} className="flex items-center gap-3 py-4">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-semibold text-white ${avatarGradient(
                    member.email,
                  )}`}
                >
                  {initials(member.name ?? member.email)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">
                      {member.name ?? "Unnamed"}
                    </p>
                    {member.isOwner && (
                      <Crown className="size-3.5 text-amber-500" />
                    )}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    {member.email}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
                  {member.status === "PENDING" && (
                    <Badge variant="warning">Pending</Badge>
                  )}
                </div>
                {canManage && (
                  <div className="flex items-center gap-2">
                    <select
                      value={member.role}
                      disabled={member.isOwner}
                      onChange={(e) =>
                        handleRole(member.id, e.target.value as WorkspaceRole)
                      }
                      className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
                      aria-label="Change role"
                    >
                      {WORKSPACE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    {!member.isOwner && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => handleRemove(member.id)}
                        className="text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
