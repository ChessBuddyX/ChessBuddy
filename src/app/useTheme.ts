"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { chapterThemes, themeKey, themes, type ChapterTheme } from "./themes";
import { chapters } from "./components/puzzles/village";
import { sets, type PieceSet } from "./components/chess/PieceArt";

type Theme = (typeof themes)[number];
export type PieceTheme = ChapterTheme | PieceSet;
type Settings = { theme: Theme; matchBoard: boolean; chapterTheme?: ChapterTheme; pieceTheme?: PieceTheme };

const defaults: Settings = { theme: themes[0], matchBoard: true };
let current = defaults;
const listeners = new Set<() => void>();
let pending: AbortController | undefined;

function apply(settings: Settings) {
  document.documentElement.dataset.theme = (settings.chapterTheme ?? settings.theme).name;
  if (current.theme === settings.theme && current.matchBoard === settings.matchBoard &&
      current.chapterTheme === settings.chapterTheme && current.pieceTheme === settings.pieceTheme) return;
  current = settings;
  listeners.forEach((notify) => notify());
}

async function restore(authPage: boolean) {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  try {
    const saved = JSON.parse(localStorage.getItem(themeKey) ?? "null");
    const theme = themes.find((item) => item.name === saved?.name);
    // Legacy settings stored matchBoard=false even when no palette was chosen.
    const standard = theme ? { theme, matchBoard: saved.boardMode !== "manual" } : defaults;
    const freeSet = sets.find(item => item.name === saved?.pieces);
    apply({ ...standard, pieceTheme: freeSet });
    const chapterTheme = chapterThemes.find(item => item.chapter === saved?.chapter);
    // Older saves paired the pieces with the board. An explicit null now means standard pieces.
    const pieceTheme = saved?.pieces === undefined ? chapterTheme
      : chapterThemes.find(item => item.chapter === saved.pieces);
    if ((!chapterTheme && !pieceTheme) || authPage) return;

    // A device can be shared. Verify the signed-in player's reward before restoring it.
    const response = await fetch("/api/puzzles/progress?view=themes", { signal: controller.signal });
    if (!response.ok) return;
    const { completedLevels } = await response.json();
    const earned = (item?: ChapterTheme) =>
      chapters.some(c => c.number === item?.chapter && completedLevels >= c.last) ? item : undefined;
    if (!controller.signal.aborted) {
      apply({ ...standard, chapterTheme: earned(chapterTheme), pieceTheme: freeSet ?? earned(pieceTheme) });
    }
  } catch {
    // An offline device can continue using the standard palette.
  }
}

export function ThemeSession() {
  const path = usePathname();
  const authPage = path === "/login" || path === "/signup";
  useEffect(() => {
    const sync = (event?: StorageEvent) => {
      if (!event || event.key === null || event.key === themeKey) void restore(authPage);
    };
    sync();
    window.addEventListener("storage", sync);
    return () => {
      pending?.abort();
      window.removeEventListener("storage", sync);
    };
  }, [authPage]);
  return null;
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function save(settings: Settings) {
  pending?.abort();
  apply(settings);
  try {
    localStorage.setItem(themeKey, JSON.stringify({
      name: settings.theme.name,
      boardMode: settings.matchBoard ? "theme" : "manual",
      chapter: settings.chapterTheme?.chapter,
      pieces: settings.pieceTheme && "chapter" in settings.pieceTheme
        ? settings.pieceTheme.chapter : settings.pieceTheme?.name ?? null,
      matchBoard: settings.matchBoard,
    }));
  } catch {
    // Keep the active theme for this session when storage is unavailable.
  }
}

export function useTheme() {
  const settings = useSyncExternalStore(subscribe, () => current, () => defaults);
  return {
    ...settings,
    theme: settings.chapterTheme ?? settings.theme,
    standardTheme: settings.theme,
    standardMatch: settings.matchBoard,
    matchBoard: !!settings.chapterTheme || settings.matchBoard,
    setChapterTheme: (chapterTheme?: ChapterTheme) => save({ ...current, chapterTheme }),
    setPieceTheme: (pieceTheme?: PieceTheme) => save({ ...current, pieceTheme }),
    setTheme: (theme: Theme) => save({ ...current, theme, chapterTheme: undefined }),
    setMatchBoard: (matchBoard: boolean) => save({ ...current, matchBoard }),
  };
}
