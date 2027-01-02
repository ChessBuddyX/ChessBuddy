import type { Move } from "chess.js";
import { evaluateStep, type Tactic } from "./tactics";

export const cycles = 7;
export const maxSetSize = 260;
export const pageSize = 20;
export const ratingBands = [
  { key: "beginner", title: "Beginner · Under 1000", min: 0, max: 999 },
  { key: "intermediate", title: "Intermediate · 1000–1499", min: 1000, max: 1499 },
  { key: "advanced", title: "Advanced · 1500–1999", min: 1500, max: 1999 },
  { key: "expert", title: "Expert · 2000+", min: 2000, max: 4000 },
] as const;

export type TrainingPuzzle = Tactic & {
  id: string;
  source: "library" | "mistake" | "practice";
  themes: string[];
  rating?: number;
};

export type Score = { ms: number; mistakes: number; hinted: boolean };
export type TrainingSet = {
  key: string;
  name: string;
  puzzles: TrainingPuzzle[];
  results: Score[];
};

export type SetSummary = { key: string; name: string; size: number; solved: number };
export type Collection = {
  sets: SetSummary[];
  active?: TrainingSet;
  unavailable?: string;
  starter: { ids: string[]; fen: string };
  librarySize: number;
  guestPack?: TrainingPuzzle[];
};
export function summary(set: TrainingSet): SetSummary {
  return { key: set.key, name: set.name, size: set.puzzles.length, solved: set.results.length };
}

export type Source = TrainingPuzzle["source"];
export type Create = { action: "create"; key: string; name: string; ids: string[]; sourceKey?: string; source?: Source };
export type Solve = { action: "solve"; key: string; offset: number; turns: string[]; ms: number };
export type Change = Create | Solve | { action: "remove"; keys: string[] };

type Entry = Pick<TrainingPuzzle, "id" | "rating" | "themes">;
export type Browse = { source: Source; theme: string; band: string; page: number; seed: number };
export type PuzzlePage = {
  matches: number;
  tags: string[];
  suggested: string[];
  items: (Entry & { fen: string })[];
};

// Repeat the same permutation across page requests, until Shuffle changes the seed.
export function browse<T extends Entry>(pool: readonly T[], query: Browse, preview: (item: T) => string): PuzzlePage {
  const band = ratingBands.find(item => item.key === query.band);
  const filtered = pool.filter(item =>
    (!query.theme || item.themes.includes(query.theme)) &&
    (!band || (item.rating !== undefined && item.rating >= band.min && item.rating <= band.max)));
  let state = query.seed;
  if (state) {
    for (let i = filtered.length - 1; i > 0; i--) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const j = Math.floor((state / 4294967296) * (i + 1));
      [filtered[i], filtered[j]] = [filtered[j], filtered[i]];
    }
  }
  const start = query.page * pageSize;
  return {
    matches: filtered.length,
    tags: Array.from(new Set(pool.flatMap(item => item.themes))).sort(),
    suggested: filtered.slice(0, maxSetSize).map(item => item.id),
    items: filtered.slice(start, start + pageSize).map(item => ({
      id: item.id, rating: item.rating, themes: item.themes, fen: preview(item),
    })),
  };
}

export function makeSet({ key, name, ids }: Create, available: TrainingPuzzle[]): TrainingSet | null {
  if (!ids.length || ids.length > maxSetSize || new Set(ids).size !== ids.length || !name.trim()) return null;
  const pool = new Map(available.map(item => [item.id, item]));
  const puzzles: TrainingPuzzle[] = [];
  for (const id of ids) {
    const puzzle = pool.get(id);
    if (!puzzle) return null;
    puzzles.push(puzzle);
  }
  return { key, name: name.trim(), puzzles, results: [] };
}

export function initialPosition(puzzle: TrainingPuzzle) {
  return {
    fen: puzzle.fen, lastMove: puzzle.lastMove, beforeOpponent: puzzle.initialFen, step: 0, hint: 0,
    mistakes: 0, hinted: false, wrong: false, played: null as Move | null,
  };
}

export function advance(puzzle: TrainingPuzzle, state: ReturnType<typeof initialPosition>, turn: string) {
  if (state.step >= puzzle.solution.length) throw new Error("Puzzle already finished");
  if (turn === "hint") {
    return { ...state, played: null, wrong: false, hinted: true, hint: Math.min(2, state.hint + 1) };
  }
  const { played, next } = evaluateStep(puzzle, state.fen, state.step, turn);
  if (!next) return { ...state, played, wrong: true, hint: 0, mistakes: state.mistakes + 1 };
  const beforeOpponent = played.after === next.fen ? undefined : played.after;
  return { ...state, ...next, beforeOpponent, played, wrong: false, hint: 0 };
}

export function replayTurns(puzzle: TrainingPuzzle, turns: string[]) {
  return turns.reduce((state, turn) => advance(puzzle, state, turn), initialPosition(puzzle));
}

export function scoreAttempt(set: TrainingSet, attempt: Solve): Score | null {
  if (set.key !== attempt.key || set.results.length !== attempt.offset ||
      attempt.offset >= cycles * set.puzzles.length) return null;
  const puzzle = set.puzzles[attempt.offset % set.puzzles.length];
  try {
    const state = replayTurns(puzzle, attempt.turns);
    return state.step === puzzle.solution.length
      ? { ms: attempt.ms, mistakes: state.mistakes, hinted: state.hinted }
      : null;
  } catch {
    return null;
  }
}

export function clean(score: Score) {
  return !score.mistakes && !score.hinted;
}

export function cycleStats(set: TrainingSet, cycle: number) {
  const size = set.puzzles.length;
  const results = set.results.slice(cycle * size, (cycle + 1) * size);
  const correct = results.filter(clean).length;
  const ms = results.reduce((total, score) => total + score.ms, 0);
  return {
    results, correct, ms, complete: results.length === size,
    missedIds: results.flatMap((score, index) => clean(score) ? [] : [set.puzzles[index].id]),
    accuracy: results.length ? Math.round(100 * correct / results.length) : null,
    average: results.length ? ms / results.length : 0,
  };
}

export function cycleHistory(set: TrainingSet) {
  const byCycle = Array.from({ length: cycles }, (_, index) => ({
    cycle: index + 1, ...cycleStats(set, index),
  }));
  const finished = byCycle.filter(row => row.complete);
  // Two seconds per percentage point. Keep millisecond precision and break ties by cycle order.
  const score = (row: typeof byCycle[number]) => row.ms - 2000 * (row.accuracy ?? 0);
  const ranked = [...finished].sort((a, b) => score(a) - score(b) || a.cycle - b.cycle);
  return {
    byCycle, finished, bestCycle: ranked[0]?.cycle,
    byBest: ranked.concat(byCycle.filter(row => !row.complete)),
  };
}

export function cycleRecord(set: TrainingSet) {
  if (!set.results.length || set.results.length % set.puzzles.length) return null;
  const { byBest, bestCycle, finished } = cycleHistory(set);
  const latest = finished.at(-1);
  if (!latest || latest.cycle !== bestCycle) return null;
  const previous = byBest[1]?.complete ? byBest[1] : undefined;
  return {
    cycle: latest.cycle, ms: latest.ms, accuracy: latest.accuracy,
    previousCycle: previous?.cycle,
    fasterMs: previous ? Math.max(0, previous.ms - latest.ms) : 0,
    accuracyGain: previous ? Math.max(0, (latest.accuracy ?? 0) - (previous.accuracy ?? 0)) : 0,
  };
}

export function currentCycle(set: TrainingSet) {
  return Math.min(cycles - 1, Math.floor(set.results.length / set.puzzles.length));
}

export function duration(ms: number) {
  if (ms > 0 && ms < 1000) return Math.max(0.1, ms / 1000).toFixed(1) + "s";
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function themeName(tag: string) {
  return tag.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
}
