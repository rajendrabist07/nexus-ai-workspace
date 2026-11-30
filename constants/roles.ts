/**
 * Workspace role model and access-control helpers.
 *
 * Roles are a strict hierarchy: OWNER > ADMIN > MEMBER > VIEWER. The numeric
 * rank drives permission checks; `can()` expresses the common authorization
 * predicates used across server actions, route handlers and UI gating.
 */

export const WORKSPACE_ROLES = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

/** Higher rank == more privileges. */
export const ROLE_RANK: Record<WorkspaceRole, number> = {
  OWNER: 4,
  ADMIN: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === "string" && (WORKSPACE_ROLES as readonly string[]).includes(value);
}

/** True when `role` is at least as privileged as `minimum`. */
export function roleAtLeast(role: WorkspaceRole, minimum: WorkspaceRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

/** Actions that require at least a given role. */
export type Permission =
  | "workspace:read"
  | "workspace:manage"
  | "member:manage"
  | "document:read"
  | "document:write"
  | "document:delete"
  | "document:share"
  | "task:read"
  | "task:write"
  | "task:assign"
  | "task:delete"
  | "project:read"
  | "project:write"
  | "project:delete"
  | "ai:use"
  | "workflow:read"
  | "workflow:write"
  | "workflow:delete"
  | "billing:read"
  | "billing:manage"
  | "settings:manage";

/** Minimum role required for each permission. */
export const PERMISSION_MIN_ROLE: Record<Permission, WorkspaceRole> = {
  "workspace:read": "VIEWER",
  "workspace:manage": "ADMIN",
  "member:manage": "ADMIN",
  "document:read": "VIEWER",
  "document:write": "MEMBER",
  "document:delete": "ADMIN",
  "document:share": "MEMBER",
  "task:read": "VIEWER",
  "task:write": "MEMBER",
  "task:assign": "MEMBER",
  "task:delete": "ADMIN",
  "project:read": "VIEWER",
  "project:write": "MEMBER",
  "project:delete": "ADMIN",
  "ai:use": "MEMBER",
  "workflow:read": "VIEWER",
  "workflow:write": "MEMBER",
  "workflow:delete": "ADMIN",
  "billing:read": "MEMBER",
  "billing:manage": "OWNER",
  "settings:manage": "OWNER",
};

/** All permissions granted to a role (transitively). */
export function permissionsForRole(role: WorkspaceRole): Permission[] {
  return (Object.keys(PERMISSION_MIN_ROLE) as Permission[]).filter(
    (permission) => roleAtLeast(role, PERMISSION_MIN_ROLE[permission]),
  );
}

/** Core authorization predicate. */
export function can(role: WorkspaceRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return roleAtLeast(role, PERMISSION_MIN_ROLE[permission]);
}

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MEMBER: "Member",
  VIEWER: "Viewer",
};

export const ROLE_DESCRIPTIONS: Record<WorkspaceRole, string> = {
  OWNER: "Full control including billing and deletion.",
  ADMIN: "Manage members, content and workspace settings.",
  MEMBER: "Create and edit content, use AI and workflows.",
  VIEWER: "Read-only access to workspace content.",
};
