/** Saved appearance. `dark` is the dim palette on `.dark`. */
export const THEME_KEY = "clariva.theme";

export type AppTheme = "light" | "dark";

export function readTheme(): AppTheme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme: AppTheme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* Private mode can refuse storage. The class still applies for this tab. */
  }
}

/** Runs before paint so a saved dim theme does not flash light. */
export const THEME_BOOT_SCRIPT = `(function(){try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.classList.add("dark")}catch(e){}})()`;
