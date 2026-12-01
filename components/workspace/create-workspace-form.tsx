"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { createWorkspaceAction } from "@/actions/workspace";

export function CreateWorkspaceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    const autoSlug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 40);
    setSlug(autoSlug);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await createWorkspaceAction({ name, slug, description });
      if (!res.success) {
        toast.error(res.error ?? "Failed to create workspace");
        return;
      }
      toast.success("Workspace created");
      setName("");
      setSlug("");
      setDescription("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-card border-border space-y-4 rounded-xl border p-6"
    >
      <div>
        <h2 className="text-base font-semibold">Create New Workspace</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Isolated multi-tenant organization with dedicated RBAC &amp; AI quota.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="ws-name"
            className="text-muted-foreground mb-1 block text-xs font-medium"
          >
            Workspace Name
          </label>
          <input
            id="ws-name"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            required
            placeholder="Acme Engineering"
            className="border-input bg-background focus:border-ring w-full rounded-lg border px-3 py-2 text-sm outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="ws-slug"
            className="text-muted-foreground mb-1 block text-xs font-medium"
          >
            URL Slug
          </label>
          <input
            id="ws-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            pattern="[a-z0-9-]+"
            placeholder="acme-engineering"
            className="border-input bg-background focus:border-ring w-full rounded-lg border px-3 py-2 font-mono text-sm outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="ws-desc"
          className="text-muted-foreground mb-1 block text-xs font-medium"
        >
          Description (optional)
        </label>
        <input
          id="ws-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Core product engineering and AI workflows"
          className="border-input bg-background focus:border-ring w-full rounded-lg border px-3 py-2 text-sm outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="bg-primary text-primary-foreground inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
        <span>{loading ? "Creating..." : "Create Workspace"}</span>
      </button>
    </form>
  );
}
