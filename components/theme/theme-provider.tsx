"use client";

import * as React from "react";

import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  applyTheme,
  readStoredTheme,
  resolveThemeMode,
  storeTheme,
  type ThemeMode,
} from "@/config/theme";

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: "light" | "dark";
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

/**
 * Theme provider.
 *
 * Initializes from local storage, applies the resolved mode to the document
 * root, and exposes a controlled API for toggling. Rendered once near the
 * root so the sidebar, navbar and toaster can read/write the theme.
 */
export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<"div">) {
  // Initialize lazily from storage (SSR-safe: returns DEFAULT_THEME when
  // `window` is unavailable). The `<html>` tag carries `suppressHydrationWarning`
  // so the first client render may differ from the server render without a
  // hydration warning.
  const [theme, setThemeState] = React.useState<ThemeMode>(() => readStoredTheme());
  const resolvedTheme = resolveThemeMode(theme);

  // Sync the resolved theme to the document root. This is a pure DOM side
  // effect (no state update), so it belongs in an effect.
  React.useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = React.useCallback((mode: ThemeMode) => {
    storeTheme(mode);
    setThemeState(mode);
  }, []);

  const toggleTheme = React.useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  const value = React.useMemo(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value} {...props}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    // Safe fallback so components never crash if rendered outside the provider.
    return {
      theme: DEFAULT_THEME,
      resolvedTheme: "light",
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}

/** Hook to read/write the persisted theme storage key (for tests/inspection). */
export { THEME_STORAGE_KEY };
