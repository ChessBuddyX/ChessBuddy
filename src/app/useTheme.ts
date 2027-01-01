"use client";

import { apiFetch } from "./clientRequests";
import { FREE_CHOICES } from "@/types/access";
import { useAccess } from "./AccessSession";
import { allowed, type Overlay } from "@/lib/developer";
import { guestSession, playerStorage, playerKey } from "./playerStorage";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { chapterThemes, imageBoards, type BoardTheme, defaultTheme, themeKey, themes, type ChapterTheme } from "./themes";
import { chapters } from "./components/puzzles/village";
import { sets, type PieceSet } from "./components/chess/PieceArt";

type Theme = (typeof themes)[number];
export type PieceTheme = ChapterTheme | PieceSet;
type Selection = {
  theme: Theme;
  matchBoard: boolean;
  adaptiveTint: boolean;
  chapterTheme?: ChapterTheme;
  boardTheme?: BoardTheme;
  pieceTheme?: PieceTheme;
};
type Rewards = { preferences?: Overlay; completed: number; simulatedRole?: string };
type Settings = Selection & Partial<Rewards> & { themePending?: boolean; boardPending?: boolean };

const defaults: Selection = { theme: defaultTheme, matchBoard: true, adaptiveTint: false };
const initialBoard = [
  `var(--initial-board-light, ${defaultTheme.board[0]})`,
  `var(--initial-board-dark, ${defaultTheme.board[1]})`,
] as const;
let current: Settings | undefined;
// Keep unverified chapter choices separate from what this player can display.
let preferred = defaults;
let verified: Rewards | undefined;
let verifiedAt = 0;
let restricted = false;
let fullAccess = false;
const starterTheme = (theme: Theme) => themes.slice(0, FREE_CHOICES).includes(theme);
const starterPieces = (pieces?: PieceTheme) => !pieces || (!("chapter" in pieces) && sets.slice(0, FREE_CHOICES - 1).includes(pieces));
const listeners = new Set<() => void>();
let pending: { controller: AbortController; result: Promise<number> } | undefined;

function apply(waiting = false) {
  const { chapterTheme, boardTheme, pieceTheme } = preferred;
  const chapterPieces = pieceTheme && "chapter" in pieceTheme;
  const rewards = verified;
  const earned = (kind: string, item?: ChapterTheme) =>
    !restricted && item && rewards && allowed(rewards.preferences, kind + "-" + item.chapter,
      fullAccess || chapters.some(c => c.number === item.chapter && rewards.completed >= c.last)) ? item : undefined;
  const settings: Settings = {
    ...preferred,
    ...verified,
    theme: restricted && !starterTheme(preferred.theme) ? defaults.theme : preferred.theme,
    chapterTheme: earned("theme", chapterTheme),
    boardTheme: restricted ? undefined : boardTheme && "surface" in boardTheme ? boardTheme : earned("board", boardTheme),
    pieceTheme: restricted && !starterPieces(pieceTheme) ? undefined : chapterPieces ? earned("piece", pieceTheme) : pieceTheme,
    themePending: !verified && waiting && !!chapterTheme,
    boardPending: !verified && waiting && !!((boardTheme && "chapter" in boardTheme) || chapterPieces),
  };
  document.documentElement.dataset.theme = settings.themePending
    ? "pending" : (settings.chapterTheme ?? settings.theme).name;
  if (current?.theme === settings.theme && current.matchBoard === settings.matchBoard &&
      current.adaptiveTint === settings.adaptiveTint &&
      current.themePending === settings.themePending && current.boardPending === settings.boardPending &&
      current.simulatedRole === settings.simulatedRole && current.preferences === settings.preferences &&
      current.completed === settings.completed && current.boardTheme === settings.boardTheme &&
      current.chapterTheme === settings.chapterTheme && current.pieceTheme === settings.pieceTheme) return;
  current = settings;
  listeners.forEach((notify) => notify());
}

async function checkRewards(signal: AbortSignal) {
  const response = await apiFetch("/api/puzzles/progress?view=themes", { signal });
  signal.throwIfAborted();
  if (response.status === 401 || response.status === 403) {
    verified = undefined;
    apply();
  }
  if (!response.ok) throw new Error("Unable to load progress");
  const { completedLevels, preferences, simulatedRole } = await response.json();
  signal.throwIfAborted();
  if (typeof completedLevels !== "number" || !Number.isSafeInteger(completedLevels) || completedLevels < 0) {
    throw new Error("Invalid chapter progress");
  }

  verified = { preferences, simulatedRole, completed: completedLevels };
  verifiedAt = Date.now();
  apply();
  return completedLevels;
}

// Passive consumers can mount after startup has already completed. Explicit
// retries, milestones and cross-tab reward changes always ask for fresh data.
export function loadRewardProgress(mode: "reuse" | "refresh" = "refresh") {
  if (guestSession) return Promise.resolve(0);
  if (pending) return pending.result;
  if (mode === "reuse" && verified && Date.now() - verifiedAt < 30_000) {
    return Promise.resolve(verified.completed);
  }
  verifiedAt = 0;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const result = checkRewards(controller.signal).catch(error => {
    // Release initial placeholders on failure. A transient refresh failure
    // leaves the verified choices for this session intact.
    if (pending?.controller === controller && !verified && (current?.themePending || current?.boardPending)) apply();
    throw error;
  }).finally(() => {
    clearTimeout(timeout);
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
  const boardTheme = saved?.board === undefined ? chapterTheme : chapterThemes.find(item => item.chapter === saved.board)
    ?? imageBoards.find(item => item.name === saved.board);
  preferred = { ...standard, adaptiveTint: saved?.adaptiveTint === true, chapterTheme, boardTheme, pieceTheme: freeSet ?? pieceTheme };
  apply(!authPage && !!pending);
}

export function ThemeSession() {
  const path = usePathname();
  const authPage = guestSession || ["/login", "/signup", "/forgot-password", "/reset-password"].includes(path);
  const access = useAccess();
  const limited = access?.limited === true;
  const hasFullAccess = access?.hasFullAccess === true;
  useLayoutEffect(() => {
    restricted = limited;
    fullAccess = hasFullAccess;
    // Resolving access can change the saved choices, but not puzzle progress.
    if (current) restore(authPage);
  }, [authPage, limited, hasFullAccess]);
  useLayoutEffect(() => {
    if (authPage) {
      pending?.controller.abort();
      pending = undefined;
      verified = undefined;
      verifiedAt = 0;
    } else {
      void loadRewardProgress("reuse").catch(() => {});
    }
    const sync = (event?: StorageEvent) => {
      if (!event || event.key === null || event.key === playerKey(themeKey)) restore(authPage);
    };
    sync();
    if (guestSession) return;
    const reload = () => { if (!authPage) void loadRewardProgress("reuse").catch(() => {}); };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("cb-rewards") : null;
    if (channel) channel.onmessage = event => {
      if (!authPage && event.data !== "visited") void loadRewardProgress().catch(() => {});
    };
    window.addEventListener("focus", reload);
    window.addEventListener("storage", sync);
    return () => {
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

function save(change: Partial<Selection>) {
  if (restricted && (change.chapterTheme || change.boardTheme || (change.theme && !starterTheme(change.theme)) || !starterPieces(change.pieceTheme))) return;
  const settings = { ...preferred, ...change };
  preferred = settings;
  apply(!!pending);
  try {
    playerStorage.setItem(themeKey, JSON.stringify({
      name: settings.theme.name,
      boardMode: settings.matchBoard ? "theme" : "manual",
      chapter: settings.chapterTheme?.chapter,
      board: settings.boardTheme && "chapter" in settings.boardTheme
        ? settings.boardTheme.chapter : settings.boardTheme?.name ?? null,
      pieces: settings.pieceTheme && "chapter" in settings.pieceTheme
        ? settings.pieceTheme.chapter : settings.pieceTheme?.name ?? null,
      matchBoard: settings.matchBoard,
      adaptiveTint: settings.adaptiveTint,
    }));
  } catch {
    // Keep the active theme for this session when storage is unavailable.
  }
}

export function useTheme() {
  const snapshot = useSyncExternalStore(subscribe, () => current, () => undefined);
  const settings: Settings = snapshot ?? defaults;
  const boardPalette = settings.boardTheme ?? settings.theme;
  return {
    ...settings,
    ready: snapshot !== undefined,
    theme: settings.chapterTheme ?? settings.theme,
    boardPalette,
    boardSurface: "surface" in boardPalette ? boardPalette.surface : undefined,
    boardColors: snapshot ? boardPalette.board : initialBoard,
    boardState: !snapshot ? "initial" : settings.boardPending ? "pending" : undefined,
    standardTheme: settings.theme,
    standardMatch: settings.matchBoard,
    matchBoard: !!settings.boardTheme || settings.matchBoard,
    setBoardTheme: (boardTheme?: BoardTheme) => save({ boardTheme }),
    setChapterTheme: (chapterTheme?: ChapterTheme) => save({
      chapterTheme, boardTheme: chapterTheme && allowed(settings.preferences, "board-" + chapterTheme.chapter,
        fullAccess || chapters.some(c => c.number === chapterTheme.chapter && (settings.completed ?? 0) >= c.last)) ? chapterTheme : undefined,
    }),
    setAdaptiveTint: (adaptiveTint: boolean) => save({ adaptiveTint }),
    setPieceTheme: (pieceTheme?: PieceTheme) => save({ pieceTheme }),
    setTheme: (theme: Theme) => save({ theme, chapterTheme: undefined, boardTheme: undefined }),
    setMatchBoard: (matchBoard: boolean) => save({ matchBoard }),
  };
}
