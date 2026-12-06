import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  icon?: ReactNode;
  className?: string;
}

export default function StatCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "bg-card text-card-foreground border-border hover:border-brand/60 rounded-xl border p-5 transition",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {title}
        </span>
        {icon && <span className="text-brand">{icon}</span>}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-mono text-3xl font-bold tracking-tight tabular-nums">{value}</p>
        {trend && (
          <span className="bg-secondary text-success border-border rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium">
            {trend}
          </span>
        )}
      </div>

      {subtitle && (
        <p className="text-muted-foreground mt-1.5 text-xs">{subtitle}</p>
      )}
    </div>
  );
}
