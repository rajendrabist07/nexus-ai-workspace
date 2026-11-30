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
  const [theme, setThemeState] = React.useState<ThemeMode>(DEFAULT_THEME);
  const [resolvedTheme, setResolvedTheme] = React.useState<"light" | "dark">(
    "light",
  );

  // Initialize on mount (client-only) so we never flash the wrong theme.
  React.useEffect(() => {
    const initial = readStoredTheme();
    const resolved = resolveThemeMode(initial);
    applyTheme(initial);
    setThemeState(initial);
    setResolvedTheme(resolved);
  }, []);

  const setTheme = React.useCallback((mode: ThemeMode) => {
    const resolved = resolveThemeMode(mode);
    applyTheme(mode);
    storeTheme(mode);
    setThemeState(mode);
    setResolvedTheme(resolved);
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
