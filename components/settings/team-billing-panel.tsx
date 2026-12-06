"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CreditCard, Mail, RotateCcw, Shield, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PLAN_TIERS, MODEL_CREDIT_RATES, type PlanTierId } from "@/constants/plans";
import { inviteMemberAction, resetDemoDataAction } from "@/actions/workspace";
import { resetSandboxQuotaAction, upgradePlanAction } from "@/actions/billing";

interface TeamBillingPanelProps {
  workspaceId: string;
  currentRole: string;
  currentTier: PlanTierId;
  creditsUsed: number;
  monthlyCredits: number;
  members: Array<{
    id: string;
    role: string;
    user: { name: string | null; email: string };
  }>;
  invites: Array<{ id: string; email: string; role: string }>;
  usageLogs: Array<{
    id: string;
    action: string;
    model: string;
    tokens: number;
    credits: number;
    createdAt: Date | string;
    user: { name: string | null; email: string };
  }>;
  billingEnabled?: boolean;
}

export function TeamBillingPanel({
  workspaceId,
  currentRole,
  currentTier,
  creditsUsed,
  monthlyCredits,
  members,
  invites,
  usageLogs,
  billingEnabled = false,
}: TeamBillingPanelProps) {
  const router = useRouter();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER" | "VIEWER">(
    "MEMBER",
  );
  const [inviting, setInviting] = useState(false);
  const [upgrading, setUpgrading] = useState<PlanTierId | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resettingQuota, setResettingQuota] = useState(false);

  async function handleResetQuota() {
    setResettingQuota(true);
    try {
      const res = await resetSandboxQuotaAction(workspaceId);
      if (!res.success) {
        toast.error(res.error ?? "Quota reset failed");
        return;
      }
      toast.success("Sandbox Evaluator Pass quota replenished to 0 used");
      router.refresh();
    } finally {
      setResettingQuota(false);
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      const res = await resetDemoDataAction(workspaceId);
      if (!res.success) {
        toast.error(res.error ?? "Reset failed");
        return;
      }
      toast.success("Demo workspace data restored");
      router.refresh();
    } finally {
      setResetting(false);
    }
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await inviteMemberAction({
        workspaceId,
        email: inviteEmail,
        role: inviteRole,
      });
      if (!res.success) {
        toast.error(res.error ?? "Invite failed");
        return;
      }
      toast.success("Invitation generated");
      setInviteEmail("");
      router.refresh();
    } finally {
      setInviting(false);
    }
  }

  async function handleUpgrade(tier: PlanTierId) {
    setUpgrading(tier);
    try {
      const res = await upgradePlanAction({ workspaceId, tier });
      if (!res.success) {
        toast.error(res.error ?? "Plan update failed");
        return;
      }
      toast.success(`Switched to ${PLAN_TIERS[tier].name} plan`);
      router.refresh();
    } finally {
      setUpgrading(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="bg-card border-border space-y-4 rounded-xl border p-6">
          <div className="flex items-center gap-2">
            <Shield className="text-brand h-4 w-4" />
            <h2 className="text-base font-semibold">Team &amp; RBAC Members</h2>
          </div>

          <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
              placeholder="teammate@company.com"
              className="border-input bg-background min-w-44 flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
            />
            <select
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(e.target.value as "ADMIN" | "MEMBER" | "VIEWER")
              }
              className="border-input bg-background rounded-lg border px-2.5 py-2 text-xs outline-none"
            >
              <option value="ADMIN">Admin</option>
              <option value="MEMBER">Member</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{inviting ? "Sending..." : "Invite"}</span>
            </button>
          </form>

          <div className="space-y-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="border-border flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium">{m.user.name ?? m.user.email}</p>
                  <p className="text-muted-foreground text-[11px]">
                    {m.user.email}
                  </p>
                </div>
                <span className="border-border bg-secondary text-brand rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold">
                  {m.role}
                </span>
              </div>
            ))}
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="border-border flex items-center justify-between rounded-lg border border-dashed px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-1.5">
                  <Mail className="text-muted-foreground h-3.5 w-3.5" />
                  {inv.email}
                </span>
                <span className="text-muted-foreground text-[10px]">
                  Pending ({inv.role})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border-border space-y-4 rounded-xl border p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CreditCard className="text-brand h-4 w-4" />
              <h2 className="text-base font-semibold">
                {currentTier === "FREE"
                  ? "Sandbox Evaluator Pass"
                  : "AI Credit Governance"}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tabular-nums">
                {creditsUsed} / {monthlyCredits} credits
              </span>
              <button
                type="button"
                onClick={() => void handleResetQuota()}
                disabled={resettingQuota || creditsUsed === 0}
                className="border-border bg-secondary hover:bg-accent inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{resettingQuota ? "Resetting..." : "Reset Demo Usage"}</span>
              </button>
            </div>
          </div>

          <div className="border-border bg-secondary/40 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px]">
            <span className="text-muted-foreground font-medium">
              Model Rates:
            </span>
            <div className="flex flex-wrap gap-2 font-mono">
              {Object.values(MODEL_CREDIT_RATES).map((rate) => (
                <span
                  key={rate.label}
                  className="border-border bg-background rounded border px-1.5 py-0.5"
                >
                  {rate.label}: {rate.baseCredits}cr
                </span>
              ))}
            </div>
          </div>

          {!billingEnabled && (
            <div className="border-border bg-secondary/50 rounded-lg border px-3 py-2 text-xs">
              <p className="font-medium">
                Sandbox Evaluator Pass Active (24h auto-replenishment)
              </p>
              <p className="text-muted-foreground mt-0.5 text-[11px]">
                No live Stripe checkout is required. Evaluators can reset usage above or switch tiers below to inspect enterprise governance.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(Object.keys(PLAN_TIERS) as PlanTierId[]).map((key) => {
              const plan = PLAN_TIERS[key];
              const isCurrent = key === currentTier;
              const isOwner = currentRole === "OWNER";
              return (
                <div
                  key={key}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isCurrent
                      ? "border-brand bg-secondary/60"
                      : "border-border bg-secondary/20"
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold">{plan.name}</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                      ${plan.monthlyPriceUsd}
                      <span className="text-muted-foreground font-sans text-[10px] font-normal">
                        /mo
                      </span>
                    </p>
                    <ul className="mt-2 space-y-1">
                      {plan.features.map((f) => (
                        <li
                          key={f}
                          className="text-muted-foreground flex items-start gap-1 text-[10px]"
                        >
                          <Check className="text-success mt-0.5 h-3 w-3 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent || upgrading === key || !isOwner}
                    onClick={() => handleUpgrade(key)}
                    className="border-border bg-background hover:bg-accent mt-4 w-full rounded-lg border py-1.5 text-[11px] font-semibold disabled:opacity-50"
                  >
                    {isCurrent
                      ? "Current Plan"
                      : !isOwner
                        ? "Owner Only"
                        : upgrading === key
                          ? "Updating..."
                          : billingEnabled
                            ? `Switch to ${plan.name}`
                            : `Demo: ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-card border-border rounded-xl border p-6">
        <h2 className="mb-4 text-base font-semibold">AI Usage Audit Trail</h2>
        {usageLogs.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            No AI usage recorded in this billing cycle yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-border text-muted-foreground border-b">
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Model</th>
                  <th className="py-2 pr-4 font-medium">User</th>
                  <th className="py-2 pr-4 font-medium">Tokens</th>
                  <th className="py-2 font-medium">Credits</th>
                </tr>
              </thead>
              <tbody>
                {usageLogs.map((log) => (
                  <tr key={log.id} className="border-border border-b last:border-b-0">
                    <td className="py-2.5 pr-4 font-medium">{log.action}</td>
                    <td className="py-2.5 pr-4 font-mono">{log.model}</td>
                    <td className="py-2.5 pr-4">
                      {log.user.name ?? log.user.email}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{log.tokens}</td>
                    <td className="py-2.5 font-mono">{log.credits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {currentRole === "OWNER" && (
        <section className="bg-card border-border flex flex-wrap items-center justify-between gap-4 rounded-xl border p-6">
          <div>
            <h2 className="text-base font-semibold">Demo Workspace Data</h2>
            <p className="text-muted-foreground text-xs">
              Owner-only action: restore the 2 seeded docs, 6 Kanban tasks, and
              1 sample workflow.
            </p>
          </div>
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleResetDemo()}
            className="border-border hover:bg-accent inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{resetting ? "Resetting..." : "Reset demo data"}</span>
          </button>
        </section>
      )}
    </div>
  );
}
