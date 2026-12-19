export type Theme = "light" | "dark";

export const THEME_KEY = "jacobos-chess-lab-theme";

const THEME_COLOR: Record<Theme, string> = {
  light: "#f4f5f7",
  dark: "#0e1014",
};

export function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

export function readTheme(): Theme {
  const attr = document.documentElement.getAttribute("data-theme");
  if (isTheme(attr)) return attr;
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (isTheme(stored)) return stored;
  } catch {
    /* private mode can block storage */
  }
  return "light";
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", THEME_COLOR[theme]);
  const appleBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleBar) appleBar.setAttribute("content", theme === "dark" ? "black-translucent" : "default");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore quota / private mode */
  }
}
