"use client";

import { allowed, type Overlay } from "@/lib/developer";
import { playerStorage, playerKey } from "./playerStorage";
import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { chapterThemes, themeKey, themes, type ChapterTheme } from "./themes";
import { chapters } from "./components/puzzles/village";
import { sets, type PieceSet } from "./components/chess/PieceArt";

type Theme = (typeof themes)[number];
export type PieceTheme = ChapterTheme | PieceSet;
type Settings = { theme: Theme; matchBoard: boolean; chapterTheme?: ChapterTheme; boardTheme?: ChapterTheme; pieceTheme?: PieceTheme; preferences?: Overlay; completed?: number; simulatedRole?: string };

const defaults: Settings = { theme: themes[0], matchBoard: true };
let current: Settings | undefined;
// Keep unverified chapter choices separate from what this player can display.
let preferred = defaults;
const listeners = new Set<() => void>();
let pending: { controller: AbortController; result: Promise<number> } | undefined;

function apply(settings: Settings) {
  document.documentElement.dataset.theme = (settings.chapterTheme ?? settings.theme).name;
  if (current?.theme === settings.theme && current.matchBoard === settings.matchBoard &&
      current.simulatedRole === settings.simulatedRole && current.preferences === settings.preferences && current.completed === settings.completed && current.boardTheme === settings.boardTheme && current.chapterTheme === settings.chapterTheme && current.pieceTheme === settings.pieceTheme) return;
  current = settings;
  listeners.forEach((notify) => notify());
}

async function checkRewards(signal: AbortSignal) {
  const response = await fetch("/api/puzzles/progress?view=themes", { signal });
  if (!response.ok) throw new Error("Unable to load progress");
  const { completedLevels, preferences, simulatedRole } = await response.json();
  signal.throwIfAborted();
  if (typeof completedLevels !== "number" || !Number.isSafeInteger(completedLevels) || completedLevels < 0) {
    throw new Error("Invalid chapter progress");
  }

  const earned = (kind: string, item?: ChapterTheme) =>
    item && allowed(preferences, kind + "-" + item.chapter, chapters.some(c => c.number === item.chapter && completedLevels >= c.last)) ? item : undefined;
  const { chapterTheme, pieceTheme } = preferred;
  apply({
    ...preferred,
    preferences, simulatedRole, completed: completedLevels,
    chapterTheme: earned("theme", chapterTheme),
    boardTheme: earned("board", preferred.boardTheme),
    pieceTheme: pieceTheme && "chapter" in pieceTheme ? earned("piece", pieceTheme) : pieceTheme,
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

function restore(authPage: boolean) {
  let saved;
  try {
    saved = JSON.parse(playerStorage.getItem(themeKey) ?? "null");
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
  const boardTheme = saved?.board === undefined ? chapterTheme : chapterThemes.find(item => item.chapter === saved.board);
  preferred = { ...standard, chapterTheme, boardTheme, pieceTheme: freeSet ?? pieceTheme };
  apply({ ...standard, pieceTheme: freeSet });
  if (!authPage) {
    // Keep the standard palette until the current player's rewards are verified.
    void loadRewardProgress().catch(() => {});
  }
}

export function ThemeSession() {
  const path = usePathname();
  const authPage = path === "/login" || path === "/signup";
  useEffect(() => {
    const sync = (event?: StorageEvent) => {
      if (!event || event.key === null || event.key === playerKey(themeKey)) restore(authPage);
    };
    sync();
    const reload = () => { if (!authPage) void loadRewardProgress().catch(() => {}); };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("cb-rewards") : null;
    if (channel) channel.onmessage = event => { if (event.data !== "visited") reload(); };
    window.addEventListener("focus", reload);
    window.addEventListener("storage", sync);
    return () => {
      pending?.controller.abort();
      pending = undefined;
      channel?.close();
      window.removeEventListener("focus", reload);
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

function save(change: Partial<Settings>) {
  const settings = { ...preferred, ...change };
  preferred = settings;
  apply({ ...(current ?? defaults), ...change });
  try {
    playerStorage.setItem(themeKey, JSON.stringify({
      name: settings.theme.name,
      boardMode: settings.matchBoard ? "theme" : "manual",
      chapter: settings.chapterTheme?.chapter,
      board: settings.boardTheme?.chapter ?? null,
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
    boardPalette: settings.boardTheme ?? settings.theme,
    standardTheme: settings.theme,
    standardMatch: settings.matchBoard,
    matchBoard: !!settings.boardTheme || settings.matchBoard,
    setBoardTheme: (boardTheme?: ChapterTheme) => save({ boardTheme }),
    setChapterTheme: (chapterTheme?: ChapterTheme) => save({
      chapterTheme, boardTheme: chapterTheme && allowed(settings.preferences, "board-" + chapterTheme.chapter,
        chapters.some(c => c.number === chapterTheme.chapter && (settings.completed ?? 0) >= c.last)) ? chapterTheme : undefined,
    }),
    setPieceTheme: (pieceTheme?: PieceTheme) => save({ pieceTheme }),
    setTheme: (theme: Theme) => save({ theme, chapterTheme: undefined, boardTheme: undefined }),
    setMatchBoard: (matchBoard: boolean) => save({ matchBoard }),
  };
}
