import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { Permission, WorkspaceRole } from "@/constants/roles";
import {
  requireWorkspacePermission,
  requireWorkspaceRole,
} from "@/services/authz.service";

export interface TenantContextParams {
  userId: string;
  workspaceId: string;
  minRole?: WorkspaceRole;
  permission?: Permission;
}

/**
 * Single Tenant Data-Access Layer (DAL).
 * Enforces RBAC membership check first, then sets pooled-connection-safe
 * transaction-local PostgreSQL session variables (`app.workspace_id`, `app.user_id`)
 * so PostgreSQL FORCE ROW LEVEL SECURITY acts as defense-in-depth.
 */
export async function withWorkspaceContext<T>(
  params: TenantContextParams,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (params.permission) {
    await requireWorkspacePermission(
      params.userId,
      params.workspaceId,
      params.permission,
    );
  } else {
    await requireWorkspaceRole(
      params.userId,
      params.workspaceId,
      params.minRole ?? "VIEWER",
    );
  }

  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`
        SELECT
          set_config('app.workspace_id', ${params.workspaceId}, true),
          set_config('app.user_id', ${params.userId}, true)
      `;
      return fn(tx);
    },
    { timeout: 15_000 },
  );
}

/**
 * Scoped transaction for public read-only document links (/docs/[slug]).
 * Sets `app.public_slug` so RLS permits reading only that matching public doc.
 */
export async function withPublicDocContext<T>(
  publicSlug: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`
        SELECT set_config('app.public_slug', ${publicSlug}, true)
      `;
      return fn(tx);
    },
    { timeout: 10_000 },
  );
}
