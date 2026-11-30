"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, LogOut, User as UserIcon, CreditCard } from "lucide-react";
import { signOut } from "@/lib/auth/client";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { initials, avatarGradient, formatCompact } from "@/lib/utils";
import { PLAN_MONTHLY_CREDITS } from "@/constants/credits";
import type { Workspace } from "@/lib/db";
import type { PlanTier } from "@prisma/client";

interface NavbarProps {
  workspace: Workspace | null;
  user: {
    id: string;
    name: string | null | undefined;
    email: string;
    image: string | null | undefined;
  };
  plan: PlanTier;
  creditsBalance: number;
}

export default function Navbar({
  workspace,
  user,
  plan,
  creditsBalance,
}: NavbarProps) {
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out.");
    router.push("/login");
    router.refresh();
  };

  const totalCredits = PLAN_MONTHLY_CREDITS[plan] ?? PLAN_MONTHLY_CREDITS.FREE;
  const creditsPct = totalCredits > 0 ? Math.min(100, (creditsBalance / totalCredits) * 100) : 0;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-8">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold">
          {workspace?.name ?? "Nexus AI Workspace"}
        </h1>
        <p className="truncate text-xs text-gray-500">
          {workspace?.description || "Your unified AI workspace"}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {/* Credits indicator */}
        <Link
          href="/billing"
          className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs transition-colors hover:bg-gray-100"
          title="View billing & usage"
        >
          <CreditCard className="size-3.5 text-gray-500" />
          <span className="font-medium">{formatCompact(creditsBalance)}</span>
          <span className="text-gray-400">credits</span>
          <span className="hidden text-gray-300 sm:inline">·</span>
          <span className="hidden text-gray-500 sm:inline">{plan}</span>
        </Link>
        {/* mini credit bar */}
        <div
          className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-gray-200 md:block"
          title={`${Math.round(creditsPct)}% credits remaining`}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${creditsPct}%` }}
          />
        </div>

        <ThemeToggle />

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex items-center gap-2 rounded-full transition-opacity hover:opacity-80"
              />
            }
          >
            <span
              className={`flex size-8 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ${avatarGradient(
                user.email,
              )}`}
            >
              {initials(user.name ?? user.email)}
            </span>
            <ChevronDown className="size-3.5 text-gray-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>
              <p className="truncate text-sm font-medium">
                {user.name ?? user.email}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/settings" />}>
              <UserIcon className="size-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/billing" />}>
              <CreditCard className="size-4" />
              Billing
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
