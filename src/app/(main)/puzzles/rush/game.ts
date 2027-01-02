import { Chess } from "chess.js";
import type { BuddyName } from "@/app/buddyChat";
import catalog from "@/backend/lib/puzzles/rush/puzzles.json";
import { practicePuzzle, type Tactic as GuestPuzzle } from "@/lib/tactics";

export const bossSeconds = 15;
export const bossBonus = 100;
export const startingLives = 5;
export const durations = [1, 3, 5] as const;
export type Duration = (typeof durations)[number];
type Kind = "standard" | "boss";
type Row = (typeof catalog)[number];
export type Rotation = { counts: Record<string, number>; recent: string[] };

export const perks: Record<BuddyName, string> = {
  ToT: "+2s every 3 solves in a row",
  "The Eternal Pawn": "Survive one game-ending miss",
  "Ember Fox": "+25 pts on regular puzzles at 3+ combo",
  Frostwing: "+3s after each miss you survive",
  "Iron Rook": "First regular miss costs no life",
  "Jade Ronin": "Keep your combo through one miss",
  "War Fan": "+100 pts for each boss win",
};

// Ratings use inclusive bounds so adjoining stages never share a rating.
export function ratingRange(number: number) {
  const min = number <= 40 ? 400 + Math.floor((number - 1) / 5) * 200 : number <= 50 ? 2000 : 2400;
  const max = number <= 40 ? min + 199 : number <= 50 ? 2399 : 3000;
  // Leave room for the full boss increase even on puzzle 59 and beyond.
  return { min, max: number % 10 === 9 ? Math.min(max, 2600) : max };
}

function dealDeck(shown?: Rotation) {
  const rows = [...catalog];
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  if (!shown) return rows;
  // One puzzle can now qualify for multiple challenges. Prefer the least
  // played positions across all of them, preserving the shuffle for ties.
  const recent = new Set(shown.recent);
  return rows.sort((a, b) => (shown.counts[a.id] ?? 0) - (shown.counts[b.id] ?? 0)
    || Number(recent.has(a.id)) - Number(recent.has(b.id)));
}

export function multiplier(combo: number) {
  return combo >= 6 ? 2 : combo >= 3 ? 1.5 : 1;
}

export function roundType(number: number): Kind {
  return number % 10 === 0 ? "boss" : "standard";
}

type Round = GuestPuzzle & {
  id: string;
  kind: Kind;
  side: "white" | "black";
  rating: number;
  bossIncrease: number;
  step: number;
  points: number;
  bonus: number;
  buddyBonus: number;
};

type Result = {
  rating: number;
  kind: Kind;
  earned: number;
  lifeCost: number;
  perk?: string;
  missed?: { fen: string; played: string; best: string };
};

type Stats = {
  buddy?: BuddyName;
  perkUsed: boolean;
  score: number;
  lives: number;
  combo: number;
  bestCombo: number;
  bossStreak: number;
  history: Result[];
  deck: Row[];
  remaining: number;
};

export type Run = Stats & {
  phase: "play" | "reply" | "feedback" | "over";
  deadline: number;
  round: Round;
  reason?: "Time’s up" | "Out of lives" | "Run ended";
};

function beginRound(state: Stats, now: number): Run {
  const number = state.history.length + 1;
  const kind = roundType(number);
  // Boss rounds always follow a standard position, even after a miss.
  const previous = kind === "boss" ? state.history[number - 2].rating : 0;
  const { min, max } = kind === "boss"
    ? { min: previous + 200, max: previous + 400 }
    : ratingRange(number);
  const row = state.deck.find(entry => entry.rating >= min && entry.rating <= max
    && (kind !== "boss" || entry.moves.split(" ").length >= 4));
  if (!row) throw new Error(`No ${kind} puzzle rated ${min}–${max}`);
  // The deck is ordered by draw priority. Move each dealt position to the
  // end so that even overlapping ranges exhaust fresh options before repeats.
  const deck = state.deck.filter(entry => entry !== row);
  deck.push(row);
  const base = 100 * multiplier(state.combo);
  const points = kind === "boss" ? base * 3 : base;
  const bonus = kind === "boss" && state.bossStreak > 0 ? bossBonus : 0;
  const buddyBonus = state.buddy === "Ember Fox" && kind === "standard" && state.combo >= 3 ? 25
    : state.buddy === "War Fan" && kind === "boss" ? 100 : 0;
  const remaining = state.remaining + (kind === "boss" ? bossSeconds * 1000 : 0);
  const puzzle = practicePuzzle(row);
  return {
    ...state, deck, phase: "play", remaining, deadline: now + remaining,
    round: {
      ...puzzle, id: row.id, side: puzzle.fen.split(" ")[1] === "w" ? "white" : "black",
      rating: row.rating, bossIncrease: kind === "boss" ? row.rating - previous : 0,
      step: 0, kind, points, bonus, buddyBonus,
    },
  };
}

export function startRun(minutes: Duration, now: number, shown?: Rotation, buddy?: BuddyName): Run {
  return beginRound({
    buddy, perkUsed: false,
    deck: dealDeck(shown), remaining: minutes * 60000, lives: startingLives, score: 0,
    combo: 0, bestCombo: 0, bossStreak: 0, history: [],
  }, now);
}

export type Action =
  | { type: "move"; move: string }
  | { type: "reply" | "advance" | "tick" | "end" };

function play(state: Run, move: string, now: number): Run {
  const { round, history, lives, bossStreak } = state;
  const board = new Chess(round.fen);
  let played;
  try {
    played = board.move(move);
  } catch {
    return state;
  }
  const expected = round.solution[round.step];
  const mate = board.isCheckmate();
  const correct = played.lan === expected || mate;
  const next = {
    ...round, fen: board.fen(), step: round.step + 1,
    lastMove: { from: played.from, to: played.to },
  };
  if (correct && next.step < round.solution.length && !mate) {
    return { ...state, round: next, phase: "reply" };
  }

  const earned = correct ? round.points + round.bonus + round.buddyBonus : 0;
  let combo = correct ? state.combo + 1 : 0;
  let lifeCost = correct ? 0 : 1;
  let remaining = state.deadline - now;
  let perkUsed = state.perkUsed;
  let perk: string | undefined;
  if (round.buddyBonus && correct) {
    perk = `+${round.buddyBonus} pts`;
  } else if (state.buddy === "ToT" && correct && combo % 3 === 0) {
    remaining += 2000;
    perk = "+2s";
  } else if (state.buddy === "Frostwing" && !correct && lifeCost < lives) {
    remaining += 3000;
    perk = "+3s";
  } else if (!correct && !perkUsed) {
    if (state.buddy === "Iron Rook" && round.kind === "standard") {
      lifeCost = 0;
      perk = "Life protected";
    } else if (state.buddy === "The Eternal Pawn" && lives === 1) {
      lifeCost = 0;
      perk = "Last life saved";
    } else if (state.buddy === "Jade Ronin" && state.combo && lifeCost < lives) {
      combo = state.combo;
      perk = "Combo saved";
    }
    perkUsed = !!perk;
  }
  const missed = correct ? undefined : {
    fen: round.fen, played: played.san, best: new Chess(round.fen).move(expected).san,
  };
  return {
    ...state, phase: "feedback", remaining, round: next, perkUsed,
    history: [...history, { rating: round.rating, kind: round.kind, earned, missed, lifeCost, perk }],
    score: state.score + earned, combo, bestCombo: Math.max(combo, state.bestCombo),
    bossStreak: round.kind !== "boss" ? bossStreak : correct ? bossStreak + 1 : 0,
    lives: Math.max(0, lives - lifeCost),
  };
}

// Only live positions spend time. Always check the deadline on input, even
// when the browser has throttled the clock in a background tab.
export function updateRun(state: Run, action: Action, now: number): Run {
  const { phase, round } = state;
  if (phase === "over") return state;
  if ((phase === "play" || phase === "reply") && now >= state.deadline) {
    return { ...state, remaining: 0, phase: "over", reason: "Time’s up" };
  }
  if (action.type === "end") return { ...state, phase: "over", reason: "Run ended" };
  if (phase === "play" && action.type === "move") return play(state, action.move, now);
  if (phase === "reply" && action.type === "reply") {
    const board = new Chess(round.fen);
    const { from, to } = board.move(round.solution[round.step]);
    return {
      ...state, phase: "play",
      round: { ...round, step: round.step + 1, fen: board.fen(), lastMove: { from, to } },
    };
  }
  if (phase === "feedback" && action.type === "advance") {
    if (!state.lives) return { ...state, phase: "over", reason: "Out of lives" };
    return beginRound(state, now);
  }
  return state;
}
