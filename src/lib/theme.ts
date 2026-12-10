/**
 * Task 99 (+110: light is the default; Settings has a Dark mode switch): app theme (Dark / Light / System), saved only on this phone (localStorage).
 * Applied as `data-theme="dark|light"` on <html>; styles.css swaps the colour tokens.
 */
export type ThemeChoice = "dark" | "light" | "system";
const KEY = "rm_theme";

export function getThemeChoice(): ThemeChoice {
  try {
    const v = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    return v === "dark" || v === "system" ? v : "light";
  } catch {
    return "light";
  }
}

export function resolveTheme(choice: ThemeChoice): "dark" | "light" {
  if (choice !== "system") return choice;
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(choice: ThemeChoice = getThemeChoice()) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = resolveTheme(choice);
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* storage unavailable */
  }
  applyTheme(choice);
}

let watching = false;
/** Re-apply when the phone switches light/dark while "System" is chosen. */
export function watchSystemTheme() {
  if (watching || typeof window === "undefined" || !window.matchMedia) return;
  watching = true;
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
    if (getThemeChoice() === "system") applyTheme("system");
  });
}

/** Inline script for <head> so the right theme paints before React loads (no flash). */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="system"){t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}`;
