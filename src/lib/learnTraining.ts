import type { TacticalMotif } from "@/types/game-review";
import type { Exercise } from "./learn";
import type { TrainingPuzzle } from "./woodpecker";

export const focuses = [
  "offensive", "defensive", "punishment", "accuracy", "development", "safety", "activity", "space", "endgame",
] as const;
export type Focus = typeof focuses[number];

export const focusNames: Record<Focus, string> = {
  offensive: "Attacking chances", defensive: "Spotting threats", punishment: "Punishing mistakes",
  accuracy: "Choosing a move", development: "Development", safety: "King safety",
  activity: "Piece activity", space: "Space control", endgame: "Endgame decisions",
};

export type GamePosition = Exercise & { sourceGameId: string; moveNumber: number; motifs?: TacticalMotif[] };
export type Signal = {
  focus: Focus;
  evidence: string;
  games: number;
  motif?: TacticalMotif;
  examples: GamePosition[];
};
export type TrainingProfile = { reviewed: number; signals: Signal[]; recent?: ReviewHistory };
export const sessionLengths = [3, 5, 10] as const;
export type SessionLength = typeof sessionLengths[number];
export function sessionLength(value: string | null): SessionLength {
  return sessionLengths.find(length => String(length) === value) ?? 3;
}
export const historyLimit = 20;
export type TrainingRound = {
  id: string;
  focus: Focus;
  mixed?: boolean;
  finishedAt?: string;
  answers: { id: string; independent: boolean; hint?: number; mistakes?: number; reviewOf?: string; reviewRound?: number;
    focus?: Focus; ms?: number }[];
};
export type Revision = {
  exerciseId: string; focus: Focus; missedAt: string; dueAt: string; step: number;
  lastRound: number; variation?: string;
};
export type RatingSnapshot = {
  roundId: string; finishedAt?: string; before: number; rating: number; independent: number; positions: number;
};
export type SkillRating = {
  rating: number;
  positions: string[];
  history: RatingSnapshot[];
};
export type Ratings = Partial<Record<Focus, SkillRating>>;
export type PracticeCounts = { rounds: number; positions: number; independent: number; solveMs?: number; timed?: number };
export type PracticeHistory = PracticeCounts & { byFocus: Partial<Record<Focus, PracticeCounts>> };
export type ReviewCounts = {
  games: number; opportunities: number; missed: number; criticalMistakes: number;
  scoreSum: number; samples: number; missedGames?: number; criticalGames?: number;
};
export type ReviewHistory = { reviewed: number; byFocus: Partial<Record<Focus, ReviewCounts>> };
export const comparisonWindow = 20;
export const minimumGames = 3;
export const minimumChances = 6;
export const improvementThreshold = 10;
export type GameSample = { games: number; missed: number; opportunities: number; score?: number };
export type GameComparison = {
  focus: Focus;
  motif?: TacticalMotif;
  trainedAt: string;
  before: GameSample;
  after: GameSample;
  status: "Gathering evidence" | "Steady" | "Improving" | "Recurring" | "Needs practice";
  recent?: GameSample;
  gain?: number;
  latestGameId?: string;
};
export type PracticeData = {
  rounds: TrainingRound[]; practice: PracticeHistory; ratings?: Ratings; revisions?: Revision[]; puzzles?: TrainingPuzzle[];
  verification?: GameComparison[];
  mastered?: Focus[];
};
export type TrainingData = TrainingProfile & PracticeData & { games: ReviewHistory };

// A mixed session counts once overall, and once for each skill it covered.
// Existing single-skill rounds store the focus only at round level.
export function bySkill(round: TrainingRound): TrainingRound[] {
  if (!round.mixed) return [round];
  const groups = new Map<Focus, TrainingRound>();
  for (const answer of round.answers) {
    const focus = answer.focus ?? round.focus;
    if (!groups.has(focus)) groups.set(focus, { id: round.id, finishedAt: round.finishedAt, focus, answers: [] });
    groups.get(focus)!.answers.push(answer);
  }
  return Array.from(groups.values());
}

export function solveTime(round: TrainingRound) {
  if (round.answers.some(a => a.ms === undefined)) return;
  return round.answers.reduce((sum, answer) => sum + answer.ms!, 0);
}

export function durationLabel(ms: number) {
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? Math.max(.1, Math.round(ms / 100) / 10) + "s"
    : Math.floor(seconds / 60) + "m " + (seconds % 60) + "s";
}

export function practiceHistory(rounds: TrainingRound[], previous?: PracticeHistory): PracticeHistory {
  const empty = (): PracticeCounts => ({ rounds: 0, positions: 0, independent: 0 });
  const totals: PracticeHistory = { ...empty(), ...previous, byFocus: { ...previous?.byFocus } };
  for (const round of rounds) {
    totals.rounds++;
    for (const { focus, answers } of bySkill(round)) {
      const skill = { ...(totals.byFocus[focus] ?? empty()) };
      skill.rounds++;
      for (const counts of [totals, skill]) {
        counts.positions += answers.length;
        counts.independent += answers.filter(answer => answer.independent).length;
        for (const answer of answers) {
          if (answer.ms === undefined) continue;
          counts.timed = (counts.timed ?? 0) + 1;
          counts.solveMs = (counts.solveMs ?? 0) + answer.ms;
        }
      }
      totals.byFocus[focus] = skill;
    }
  }
  return totals;
}
