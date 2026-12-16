import { Types } from "mongoose";
export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "book";


export type GameReviewStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

export interface GameReviewMove {
  nodeId: string;
  ply: number;
  classification: MoveClassification;

  // All evaluations use White's perspective, in centipawns.
  evaluationBeforeWhiteCp: number;
  evaluationAfterWhiteCp: number;

  // Expected-points loss from the mover's perspective.
  expectedPointsLoss: number;

  bestMoveUci: string;
  bestLineUci: string[];
}

export interface GameReview {
  gameId: Types.ObjectId;
  userId: Types.ObjectId;

  // Hash of starting FEN + ordered main-line UCI moves.
  mainlineSignature: string;

  engineVersion: string;
  analysisVersion: number;
  depth: number;
  multiPV: number;

  status: GameReviewStatus;
  analyzedPositions: number;
  totalPositions: number;
  failureReason?: string;

  white: {
    accuracy: number;
    counts: Record<MoveClassification, number>;
  };

  black: {
    accuracy: number;
    counts: Record<MoveClassification, number>;
  };

  moves: GameReviewMove[];

  createdAt?: Date;
  updatedAt?: Date;
}

export interface SaveGameReviewInput {
    engineVersion: string;
    analysisVersion: number;
    depth: number;
    multiPV: number;
    whiteAccuracy: number;
    blackAccuracy: number;
    moves: GameReviewMove[];
}