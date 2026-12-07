import { useSyncExternalStore } from "react";

import { THEME_KEY, loadJSON, saveJSON } from "./storage";

/** App-wide light/dark theme, shared by every component that asks for it. */

function initialTheme() {
  const saved = loadJSON(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "light";
}

let current = null;
const listeners = new Set();

export function getTheme() {
  if (current === null) current = initialTheme();
  return current;
}

export function applyTheme(theme = getTheme()) {
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme) {
  current = theme;
  saveJSON(THEME_KEY, theme);
  applyTheme(theme);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme);
  const toggle = () => setTheme(theme === "dark" ? "light" : "dark");
  return [theme, toggle];
}
