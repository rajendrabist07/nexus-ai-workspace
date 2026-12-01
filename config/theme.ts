export type ThemeMode = "light" | "dark" | "system";

export const themeConfig = {
  defaultTheme: "dark" as ThemeMode,
  storageKey: "nexus-ai-theme",
  radius: "0.625rem",
  accents: {
    primary: "#6366f1",
    secondary: "#0ea5e9",
    success: "#10b981",
    warning: "#f59e0b",
    danger: "#ef4444",
  },
} as const;
