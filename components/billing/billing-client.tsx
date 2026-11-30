"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Check, Sparkles, ExternalLink, Zap } from "lucide-react";
import { formatCompact, formatDate } from "@/lib/utils";
import type { PlanTier } from "@prisma/client";

interface Plan {
  id: PlanTier;
  name: string;
  priceMonthly: number | null;
  priceYearly: number | null;
  credits: number;
  description: string;
  features: string[];
}

interface UsageStats {
  totalTokens: number;
  totalCredits: number;
  byType: Array<{ type: string; tokens: number; credits: number }>;
}

interface BillingClientProps {
  workspaceId: string;
  currentPlan: PlanTier;
  creditsBalance: number;
  creditsUsed: number;
  creditsResetAt: string | null;
  canManage: boolean;
  plans: Plan[];
  usage: UsageStats;
}

export function BillingClient({
  workspaceId,
  currentPlan,
  creditsBalance,
  creditsUsed,
  creditsResetAt,
  canManage,
  plans,
  usage,
}: BillingClientProps) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<PlanTier | null>(null);
  const [switching, setSwitching] = React.useState(false);

  const total = creditsBalance + creditsUsed;

  const handleSelect = async () => {
    if (!selected) return;
    setSwitching(true);
    try {
      const response = await fetch(`/api/billing?workspaceId=${workspaceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selected, billingInterval: "MONTHLY" }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error?.message ?? "Could not update plan.");
        return;
      }
      toast.success(`Switched to the ${data.plan} plan.`);
      router.refresh();
    } catch {
      toast.error("Could not update plan.");
    } finally {
      setSwitching(false);
      setSelected(null);
    }
  };

  const handlePortal = async () => {
    const response = await fetch(`/api/billing/portal?workspaceId=${workspaceId}`, {
      method: "POST",
    });
    const data = await response.json();
    if (data.url) {
      window.open(data.url, "_blank");
    } else {
      toast.info(data.message ?? "Billing portal is not configured.");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Billing</h1>
        <p className="text-muted-foreground">
          Manage your plan, AI credits and usage.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Current usage */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="size-4" />
              Credit usage
            </CardTitle>
            <CardDescription>
              {formatCompact(creditsBalance)} credits remaining of{" "}
              {formatCompact(total)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Progress value={total > 0 ? (creditsBalance / total) * 100 : 0} />
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Balance</p>
                <p className="font-medium">{formatCompact(creditsBalance)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Used this period</p>
                <p className="font-medium">{formatCompact(creditsUsed)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Plan</p>
                <p className="font-medium">{currentPlan}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Resets</p>
                <p className="font-medium">
                  {creditsResetAt ? formatDate(creditsResetAt) : "—"}
                </p>
              </div>
            </div>

            {usage.byType.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Usage by type</p>
                {usage.byType.map((t) => (
                  <div
                    key={t.type}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-muted-foreground">{t.type}</span>
                    <span className="font-medium">
                      {formatCompact(t.credits)} credits ·{" "}
                      {formatCompact(t.tokens)} tokens
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Portal */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Manage subscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Open the billing portal to update payment methods and invoices.
            </p>
            <Button onClick={handlePortal} variant="outline" className="w-full">
              <ExternalLink className="size-4" />
              Billing portal
            </Button>
            <p className="text-xs text-muted-foreground">
              {canManage
                ? "You can change the plan below."
                : "Only the workspace owner can manage billing."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Plans */}
      <div>
        <h2 className="mb-4 text-xl font-semibold">Plans</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = plan.id === currentPlan;
            return (
              <Card
                key={plan.id}
                className={`relative flex flex-col ${isCurrent ? "ring-2 ring-primary" : ""}`}
              >
                {isCurrent && (
                  <Badge className="absolute right-4 top-4" variant="success">
                    Current
                  </Badge>
                )}
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {plan.name}
                  </CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <p className="font-heading text-2xl font-semibold">
                    {plan.priceMonthly === null
                      ? "Custom"
                      : `$${plan.priceMonthly}`}
                    {plan.priceMonthly !== null && (
                      <span className="text-sm font-normal text-muted-foreground">
                        {" "}
                        / mo
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatCompact(plan.credits)} AI credits / month
                  </p>
                  <ul className="mt-4 space-y-2 text-sm">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="size-4 shrink-0 text-primary" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {canManage && !isCurrent && (
                    <Button
                      className="mt-6 w-full"
                      variant={plan.id === "PRO" ? "default" : "outline"}
                      disabled={switching}
                      onClick={() => setSelected(plan.id)}
                    >
                      <Sparkles className="size-4" />
                      Switch to {plan.name}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle>Confirm plan change</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm">
                Switch your workspace to the{" "}
                <span className="font-medium">{selected}</span> plan? Your credit
                pool will be replenished immediately.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Cancel
                </Button>
                <Button onClick={handleSelect} disabled={switching}>
                  {switching ? "Switching…" : "Confirm"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
