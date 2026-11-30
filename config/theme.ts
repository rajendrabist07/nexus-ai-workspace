/**
 * Theme configuration for the design system.
 *
 * The UI toggles the `dark` class on the document root. Color tokens are
 * defined as CSS variables in `app/globals.css`; here we only expose the
 * runtime contract (available themes, storage key, and defaults).
 */

export type ThemeMode = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "nexus-theme";

export const THEME_MODES: readonly ThemeMode[] = ["light", "dark", "system"] as const;

export const DEFAULT_THEME: ThemeMode = "system";

/**
 * Apply a theme mode to the document. `system` follows the OS preference via
 * `prefers-color-scheme`. Returns the resolved mode actually applied.
 */
export function resolveThemeMode(mode: ThemeMode): "light" | "dark" {
  if (mode !== "system") return mode;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyTheme(mode: ThemeMode): "light" | "dark" {
  const resolved = resolveThemeMode(mode);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  return resolved;
}

export function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    /* localStorage may be unavailable (private mode) — fall back to default. */
  }
  return DEFAULT_THEME;
}

export function storeTheme(mode: ThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    /* ignore storage failures */
  }
}
