
import type { Types } from "mongoose";

// ─── Enums / Union Types ─────────────────────────────────────

export type PuzzleSource = "library" | "mistake";

export type PuzzleDifficulty = "easy" | "medium" | "hard";

export type PuzzleStatus = "not-started" | "in-progress" | "completed";

export type JourneyStatus = "locked" | "unlocked" | "completed";

export type PuzzleClassification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "book";

export type DailyPuzzleStatus = "draft" | "published";

// ─── Puzzle ──────────────────────────────────────────────────

export interface Puzzle {
  _id: Types.ObjectId;

  title?: string;

  fen: string;
  initialFen?: string | null;

  sideToMove: "w" | "b";

  lastMove?: {
    from: string;
    to: string;
  } | null;

  // UCI moves: first move is the expected solution.
  solutionMoves: string[];

  rating: number;
  difficulty: PuzzleDifficulty;
  themes: string[];

  source: PuzzleSource;

  // Present only for puzzles generated from a user's game.
  userId?: Types.ObjectId;
  sourceGameId?: Types.ObjectId;
  sourceReviewId?: Types.ObjectId;
  sourceNodeId?: string;
  sourcePly?: number;
  playedMoveUci?: string;
  classification?: PuzzleClassification;

  // External puzzle reference, if applicable.
  externalId?: string | null;

  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

// ─── Daily Puzzle ────────────────────────────────────────────

export interface DailyPuzzleItem {
  puzzleId: Types.ObjectId;
  order: number;
}

export interface DailyPuzzle {
  _id: Types.ObjectId;

  // Calendar date in YYYY-MM-DD format.
  dateKey: string;

  puzzles: DailyPuzzleItem[];

  status: DailyPuzzleStatus;

  publishedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

// ─── Daily Puzzle Completion ─────────────────────────────────

export interface DailyPuzzleCompletion {
  dateKey: string;
  puzzleId: Types.ObjectId;
  completedAt: Date;
}

// ─── Journey Progress ────────────────────────────────────────

export interface JourneyProgress {
  journeyId: string;

  status: JourneyStatus;

  completedPuzzleIds: Types.ObjectId[];

  unlockedAt?: Date;
  completedAt?: Date;
}

// ─── User Puzzle Progress ────────────────────────────────────
export interface PracticeQueueProgress {
  batchNumber: number;
  puzzleIds: Types.ObjectId[];
  completedPuzzleIds: Types.ObjectId[];
  assignedAt: Date | null;

  // Temporary lease used while generating a batch.
  generationToken: string | null;
  generationLockUntil: Date | null;
}
export interface UserPuzzleProgress {
  _id: Types.ObjectId;

  userId: Types.ObjectId;

  // Only successfully solved daily puzzles are recorded here.
  dailyCompletions: DailyPuzzleCompletion[];
  practiceQueue: PracticeQueueProgress;

  journey: JourneyProgress[];

  // Aggregate puzzle statistics.
  totalSolved: number;
  totalAttempted: number;

  createdAt: Date;
  updatedAt: Date;
}
