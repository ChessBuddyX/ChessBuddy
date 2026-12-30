"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useSyncExternalStore } from "react";
import { useAccess } from "./AccessSession";
import { FREE_CHOICES } from "@/types/access";
import { usePathname } from "next/navigation";
import { chapterThemes, themeKey, themes, type ChapterTheme } from "./themes";
import { chapters } from "./components/puzzles/village";
import { sets, type PieceSet } from "./components/chess/PieceArt";

type Theme = (typeof themes)[number];
export type PieceTheme = ChapterTheme | PieceSet;
type Settings = { theme: Theme; matchBoard: boolean; chapterTheme?: ChapterTheme; pieceTheme?: PieceTheme };

const defaults: Settings = { theme: themes[0], matchBoard: true };
let current: Settings | undefined;
// Keep unverified chapter choices separate from what this player can display.
let preferred = defaults;
const listeners = new Set<() => void>();
let pending: { controller: AbortController; result: Promise<number> } | undefined;

const starterTheme = (theme: Theme) => themes.slice(0, FREE_CHOICES).includes(theme);
// Standard pieces occupy the first position in Settings.
const starterPieces = (pieces?: PieceTheme) => !pieces || (!("chapter" in pieces) && sets.slice(0, FREE_CHOICES - 1).includes(pieces));
let restricted = true;

function apply(settings: Settings) {
  if (restricted) {
    settings = {
      theme: starterTheme(settings.theme) ? settings.theme : defaults.theme,
      matchBoard: settings.matchBoard,
      pieceTheme: starterPieces(settings.pieceTheme) ? settings.pieceTheme : undefined,
    };
  }
  document.documentElement.dataset.theme = (settings.chapterTheme ?? settings.theme).name;
  if (current?.theme === settings.theme && current.matchBoard === settings.matchBoard &&
      current.chapterTheme === settings.chapterTheme && current.pieceTheme === settings.pieceTheme) return;
  current = settings;
  listeners.forEach((notify) => notify());
}

async function checkRewards(signal: AbortSignal) {
  const response = await apiFetch("/api/puzzles/progress?view=themes", { signal });
  if (!response.ok) throw new Error("Unable to load progress");
  const { completedLevels } = await response.json();
  signal.throwIfAborted();
  if (typeof completedLevels !== "number" || !Number.isSafeInteger(completedLevels) || completedLevels < 0) {
    throw new Error("Invalid chapter progress");
  }

  const earned = (item?: ChapterTheme) =>
    chapters.some(c => c.number === item?.chapter && completedLevels >= c.last) ? item : undefined;
  const { chapterTheme, pieceTheme } = preferred;
  apply({
    ...preferred,
    chapterTheme: earned(chapterTheme),
    pieceTheme: pieceTheme && "chapter" in pieceTheme ? earned(pieceTheme) : pieceTheme,
  });
  return completedLevels;
}

// Settings, the buddy picker and session restoration can mount together.
// Share only the in-flight check, so a retry also restores saved rewards.
export function loadRewardProgress() {
  if (pending) return pending.result;
  const controller = new AbortController();
  const result = checkRewards(controller.signal).finally(() => {
    if (pending?.controller === controller) pending = undefined;
  });
  pending = { controller, result };
  return result;
}

function restore(authPage: boolean, isMember: boolean) {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(themeKey) ?? "null");
  } catch {
    // Storage may be unavailable or contain malformed preferences.
    saved = null;
  }
  const theme = themes.find((item) => item.name === saved?.name);
  // Legacy settings stored matchBoard=false even when no palette was chosen.
  const standard = theme ? { theme, matchBoard: saved.boardMode !== "manual" } : defaults;
  const freeSet = sets.find(item => item.name === saved?.pieces);
  const chapterTheme = chapterThemes.find(item => item.chapter === saved?.chapter);
  // Older saves paired the pieces with the board. An explicit null now means standard pieces.
  const pieceTheme = saved?.pieces === undefined ? chapterTheme
    : chapterThemes.find(item => item.chapter === saved.pieces);
  preferred = { ...standard, chapterTheme, pieceTheme: freeSet ?? pieceTheme };
  if (!authPage && isMember) {
    apply(preferred);
    return;
  }
  apply({ ...standard, pieceTheme: freeSet });
  if (!restricted && !authPage && (chapterTheme || pieceTheme)) {
    // Keep the standard palette until the current player's rewards are verified.
    void loadRewardProgress().catch(() => {});
  }
}

export function ThemeSession() {
  const path = usePathname();
  const authPage = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(path);
  const access = useAccess();
  const limited = access?.limited;
  const isMember = access?.isMember === true;
  useEffect(() => () => {
    pending?.controller.abort();
    pending = undefined;
  }, [authPage, isMember]);
  useEffect(() => {
    restricted = limited !== false;
    const sync = (event?: StorageEvent) => {
      if (!event || event.key === null || event.key === themeKey) restore(authPage, isMember);
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [authPage, limited, isMember]);
  return null;
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function save(change: Partial<Settings>) {
  if (restricted && (change.chapterTheme || (change.theme && !starterTheme(change.theme)) || !starterPieces(change.pieceTheme))) return;
  const settings = { ...preferred, ...change };
  preferred = settings;
  apply({ ...(current ?? defaults), ...change });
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
  const snapshot = useSyncExternalStore(subscribe, () => current, () => undefined);
  const settings = snapshot ?? defaults;
  return {
    ...settings,
    ready: snapshot !== undefined,
    theme: settings.chapterTheme ?? settings.theme,
    standardTheme: settings.theme,
    standardMatch: settings.matchBoard,
    matchBoard: !!settings.chapterTheme || settings.matchBoard,
    setChapterTheme: (chapterTheme?: ChapterTheme) => save({ chapterTheme }),
    setPieceTheme: (pieceTheme?: PieceTheme) => save({ pieceTheme }),
    setTheme: (theme: Theme) => save({ theme, chapterTheme: undefined }),
    setMatchBoard: (matchBoard: boolean) => save({ matchBoard }),
  };
}
