"use client";

import { useSyncExternalStore } from "react";
import { themeKey, themes } from "./themes";

type Theme = (typeof themes)[number];
type Settings = { theme: Theme; matchBoard: boolean };

const defaults: Settings = { theme: themes[0], matchBoard: true };
let current = defaults;
const listeners = new Set<() => void>();

function apply(settings: Settings) {
  document.documentElement.dataset.theme = settings.theme.name;
  if (current.theme === settings.theme && current.matchBoard === settings.matchBoard) return;
  current = settings;
  listeners.forEach((notify) => notify());
}

function restore(event?: StorageEvent) {
  if (event && event.key !== null && event.key !== themeKey) return;
  try {
    const saved = JSON.parse(localStorage.getItem(themeKey) ?? "null");
    const theme = themes.find((item) => item.name === saved?.name);
    // Legacy settings stored matchBoard=false even when no palette was chosen.
    apply(theme ? { theme, matchBoard: saved.boardMode !== "manual" } : defaults);
  } catch {
    apply(defaults);
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    restore();
    window.addEventListener("storage", restore);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.removeEventListener("storage", restore);
  };
}

function save(settings: Settings) {
  apply(settings);
  try {
    localStorage.setItem(themeKey, JSON.stringify({
      name: settings.theme.name,
      boardMode: settings.matchBoard ? "theme" : "manual",
    }));
  } catch {
    // Keep the active theme for this session when storage is unavailable.
  }
}

export function useTheme() {
  const settings = useSyncExternalStore(subscribe, () => current, () => defaults);
  return {
    ...settings,
    setTheme: (theme: Theme) => save({ theme, matchBoard: current.matchBoard }),
    setMatchBoard: (matchBoard: boolean) => save({ ...current, matchBoard }),
  };
}
