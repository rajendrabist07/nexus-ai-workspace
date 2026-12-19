export const PRIVATE_ROUTES = [
  "/api",
  "/workspace",
  "/copilot",
  "/documents",
  "/tasks",
  "/workflows",
  "/settings",
  "/marketing",
] as const;

export const PRIVATE_DISALLOW_PATHS = PRIVATE_ROUTES.map((route) =>
  route === "/api" ? "/api/" : route,
);

export const PUBLIC_STATIC_ROUTES = [
  { path: "/", changeFrequency: "weekly" as const, priority: 1 },
  { path: "/llms.txt", changeFrequency: "weekly" as const, priority: 0.9 },
  { path: "/llms-full.txt", changeFrequency: "weekly" as const, priority: 0.8 },
  { path: "/register", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/login", changeFrequency: "monthly" as const, priority: 0.6 },
] as const;

export const PUBLIC_ALLOW_PATHS = [
  "/",
  "/llms.txt",
  "/llms-full.txt",
  "/login",
  "/register",
  "/docs/",
] as const;

export function isPrivateRoute(pathname: string): boolean {
  const normalized = pathname.trim().toLowerCase();
  return PRIVATE_ROUTES.some(
    (route) => normalized === route || normalized.startsWith(`${route}/`),
  );
}
