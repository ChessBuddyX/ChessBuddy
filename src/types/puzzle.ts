
import type { Types } from "mongoose";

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

export interface Puzzle {
  _id: Types.ObjectId;

  title?: string;

  fen: string;
  sideToMove: "w" | "b";


  // UCI moves: first move is the expected solution.
  solutionMoves: string[];

  rating: number;
  difficulty: PuzzleDifficulty;
  themes: string[];

  source: PuzzleSource;

  // Present only for puzzles generated from a user's game.
  userId?: Types.ObjectId;
  sourceGameId?: Types.ObjectId;
  externalId?:string | null;
  sourceReviewId?: Types.ObjectId;
  sourceNodeId?: string;
  sourcePly?: number;
  playedMoveUci?: string;
  classification?: PuzzleClassification;

  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export interface DailyPuzzleItem {
  puzzleId: Types.ObjectId;
  order: number;
}

export interface DailyPuzzle {
  _id: Types.ObjectId;

  // Calendar date in YYYY-MM-DD format.
  dateKey: string;

  puzzles: DailyPuzzleItem[];

  status: "draft" | "published";

  publishedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export interface DailyPuzzleCompletion {
  dateKey: string;
  puzzleId: Types.ObjectId;
  completedAt: Date;
}

export interface JourneyProgress {
  journeyId: string;
  status: JourneyStatus;
  completedPuzzleIds: Types.ObjectId[];
  unlockedAt?: Date;
  completedAt?: Date;
}

export interface UserPuzzleProgress {
  _id: Types.ObjectId;

  userId: Types.ObjectId;

  dailyCompletions: DailyPuzzleCompletion[];

  journey: JourneyProgress[];

  totalSolved: number;
  totalAttempted: number;

  createdAt: Date;
  updatedAt: Date;
}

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
