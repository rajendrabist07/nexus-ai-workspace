export const ROLES = {
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  MEMBER: "MEMBER",
  VIEWER: "VIEWER",
} as const;

export type WorkspaceRole = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_HIERARCHY: Record<WorkspaceRole, number> = {
  OWNER: 4,
  ADMIN: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export type Permission =
  | "workspace:delete"
  | "workspace:update"
  | "billing:manage"
  | "members:manage"
  | "content:write"
  | "content:read"
  | "ai:execute";

const ROLE_PERMISSIONS: Record<WorkspaceRole, readonly Permission[]> = {
  OWNER: [
    "workspace:delete",
    "workspace:update",
    "billing:manage",
    "members:manage",
    "content:write",
    "content:read",
    "ai:execute",
  ],
  ADMIN: [
    "workspace:update",
    "members:manage",
    "content:write",
    "content:read",
    "ai:execute",
  ],
  MEMBER: ["content:write", "content:read", "ai:execute"],
  VIEWER: ["content:read"],
};

export function hasMinRole(
  role: WorkspaceRole | string | undefined | null,
  minRole: WorkspaceRole,
): boolean {
  if (!role || !(role in ROLE_HIERARCHY)) {
    return false;
  }
  return ROLE_HIERARCHY[role as WorkspaceRole] >= ROLE_HIERARCHY[minRole];
}

export function hasPermission(
  role: WorkspaceRole | string | undefined | null,
  permission: Permission,
): boolean {
  if (!role || !(role in ROLE_PERMISSIONS)) {
    return false;
  }
  return ROLE_PERMISSIONS[role as WorkspaceRole].includes(permission);
}

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MEMBER: "Member",
  VIEWER: "Viewer",
};
