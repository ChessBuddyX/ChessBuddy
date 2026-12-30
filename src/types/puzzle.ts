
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
  verified?: boolean;
  dailyKey?: string;
  personal?: PersonalPuzzle;
  availableHouse?: number;
  _id: Types.ObjectId;
  title?: string;
  fen: string;
  initialFen?: string | null;
  sideToMove: "w" | "b";
  lastMove?: {
    from: string;
    to: string;
  } | null;
  solutionMoves: string[];
  rating: number;
  plays?: number;
  difficulty: PuzzleDifficulty;
  themes: string[];
  source: PuzzleSource;
  userId?: Types.ObjectId;
  sourceGameId?: Types.ObjectId;
  sourceReviewId?: Types.ObjectId;
  sourceNodeId?: string;
  sourcePly?: number;
  playedMoveUci?: string;
  classification?: PuzzleClassification;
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
  unlockedAt?: Date | null;
  completedAt?: Date | null;
}

// ─── Practice Queue ─────────────────────────────────────────

export interface PracticeQueueProgress {
  rated?: boolean;
  batchNumber: number;
  puzzleIds: Types.ObjectId[];
  completedPuzzleIds: Types.ObjectId[];
  assignedAt: Date | null;
}

// ─── User Puzzle Progress ────────────────────────────────────

export interface Repetition {
  missedAt: Date;
  dueAt: Date;
  step: number;
}

export interface UserPuzzleProgress {
  unreadRewards?: string[];
  unreadLevels?: number[];
  levelDates?: Record<string, Date>;
  practiceDays?: Map<string, number> | Record<string, number>;
  recallDays?: Map<string, number> | Record<string, number>;
  repetitions?: Map<string, Repetition> | Record<string, Repetition>;
  personalSolves?: PersonalSolve[];
  personalActivity?: Map<string, { failed?: number; recalls?: Map<string, number> }>;
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  dailyCompletions: DailyPuzzleCompletion[];
  journey: JourneyProgress[];
  puzzleRating?: number;
  practiceQueue: PracticeQueueProgress;
  totalSolved: number;
  totalAttempted: number;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Puzzle Attempt ──────────────────────────────────────────

export interface PuzzleAttempt {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  puzzleId: Types.ObjectId;
  solved: boolean;
  movesPlayed: string[];
  hintsUsed: number;
  startedAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Puzzle API / Page Types ─────────────────────────────────

export interface PuzzleProgress {
  completed: boolean;
  attempts: number;
  hintsUsed: number;
  completedAt: string | null;
}

export interface PersonalSolve {
  puzzleId: Types.ObjectId;
  house: number;
  solvedAt: Date;
  attempts: number;
  hints: number;
}

export interface PersonalPuzzle {
  white: string;
  black: string;
  gameId: string;
  nodeId: string;
  moveNumber: number;
  played: string;
  best: string;
  focus: string;
  explanation: string;
  depth: number;
}

export interface PuzzleData {
  reviewDay?: number;
  personal?: PersonalPuzzle;
  id: string;
  _id?: string;
  databaseId?: string;
  initialFen?: string;
  fen: string;
  rating: number;
  themes: string[];
  lichessRating?: number;
  plays: number;
  solution: string[];
  initialPly: number;
  lastMove?: {
    from: string;
    to: string;
  } | null;
  progress: PuzzleProgress;
}

export interface PracticeBatchPuzzle
  extends Omit<PuzzleData, "progress"> {
  databaseId: string;
  locked?: false;
  completed: boolean;
  completedAt: string | null;
}

export interface PracticeBatchResponse {
  newLevel?: boolean;
  due?: PracticeBatchPuzzle[];
  unassigned?: { gameId: string; title?: string };
  batchNumber: number;
  currentLevel: number;
  levelCount: number;
  puzzleRating: number;
  lockedRatings: number[];
  puzzles: (PracticeBatchPuzzle | (Pick<PracticeBatchPuzzle, "id" | "databaseId" | "rating" | "themes" | "completed"> & {
    locked: true;
    personal?: never;
  }))[];
}

export interface DailyCompleteResponse {
  success: boolean;
  solved: boolean;
  alreadyCompleted: boolean;
  message: string;
  progress: {
    completed: boolean;
    completedAt: string | null;
  };
}

export interface PuzzleCompleteResponse {
  milestone?: number;
  success: boolean;
  solved: boolean;
  message: string;
  alreadyCompleted?: boolean;
  progress?: {
    completed: boolean;
    completedAt: string | null;
  };
}

// ─── Puzzle Session Types ────────────────────────────────────

export type PuzzleKind = "daily" | "practice";

export type HintLevel = "none" | "piece" | "move";

export type PuzzleOutcome =
  | "playing"
  | "playing-solution"
  | "solved"
  | "solution";

export type MainTab = "daily" | "practice";

export type VillageStatus = "locked" | "unlocked" | "completed";

export interface VillagePuzzle {
  replayLocked?: boolean;
  personal?: boolean;
  puzzleId: string;
  position: number;
  status: VillageStatus;
  rating: number;
  themes: string[];
}
