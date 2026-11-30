/**
 * Canonical route paths and route-name constants.
 * Centralizing routes avoids drift between guards, navigation, and redirects.
 */

export const ROUTES = {
  home: "/",
  marketing: "/",
  login: "/login",
  register: "/register",

  // Dashboard
  dashboard: "/",
  copilot: "/copilot",
  documents: "/documents",
  document: (id: string) => `/documents/${id}`,
  tasks: "/tasks",
  projects: "/projects",
  workflows: "/workflows",
  team: "/team",
  billing: "/billing",
  settings: "/settings",
} as const;

/** Routes that require an authenticated session. */
export const AUTH_REQUIRED_ROUTES: readonly string[] = [
  ROUTES.dashboard,
  ROUTES.copilot,
  ROUTES.documents,
  ROUTES.tasks,
  ROUTES.projects,
  ROUTES.workflows,
  ROUTES.team,
  ROUTES.billing,
  ROUTES.settings,
];

/** Routes that should redirect authenticated users away from (e.g. /login). */
export const AUTH_GUEST_ONLY_ROUTES: readonly string[] = [
  ROUTES.login,
  ROUTES.register,
];

/** Path prefixes for API route groups. */
export const API_ROUTES = {
  auth: "/api/auth",
  workspaces: "/api/workspaces",
  documents: "/api/documents",
  projects: "/api/projects",
  tasks: "/api/tasks",
  ai: "/api/ai",
  usage: "/api/usage",
  billing: "/api/billing",
  search: "/api/search",
} as const;
