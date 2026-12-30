
import { Types } from "mongoose";
import type { ChessMoveData } from "./chess/game";

// Included in the details response from the saved game, not duplicated in MongoDB.
export interface ReviewPosition {
  nodeId: string;
  fen: string;
  move: Pick<ChessMoveData, "from" | "to" | "color" | "piece" | "san" | "promotion"> | null;
}

export const CLASSIFICATIONS = [
  "brilliant",
  "great",
  "best",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
  "book",
] as const;

export const PHASES = [
  "opening",
  "middlegame",
  "endgame",
] as const;


export interface PieceActivityAnalysis {
  score: number;
  sampledPositions: number;
  mobility: number;
  squareControl: number;
  centralization: number;
  coordination: number;
  outposts: number;
  restriction: number;
}


export interface SpaceControlPiecePair {
  firstSquare: string;
  secondSquare: string;
}

export interface SpaceControlEvidence {
  controlledSquares: string[];
  stableSquares: string[];
  contestedSquares: string[];

  unstableFriendlyPieces: string[];
  defendedFriendlyPieces: string[];
  attackedFriendlyPieces: string[];

  connectedPiecePairs: SpaceControlPiecePair[];
  isolatedPieces: string[];

  advancedPawns: string[];
  supportedAdvancedPawns: string[];
  unsupportedAdvancedPawns: string[];
  passedPawns: string[];

  pressuredOpponentPieces: string[];
}

export interface SpaceControlMetrics {
   score: number;
  squareInfluence: number;
  controlStability: number;
  pieceCoordination: number;
  pawnSpace: number;
  opponentRestriction: number;
  centralControl: number;
  territoryControl: number;
}

export interface SpaceControlSnapshot extends SpaceControlMetrics {
  nodeId: string;
  ply: number;
  fen: string;
  evidence: SpaceControlEvidence;
}

export interface SpaceControlAnalysis extends SpaceControlMetrics {
  sampledPositions: number;
  timeline: SpaceControlSnapshot[];
}

export interface DevelopmentMetricScores {
  minorDevelopment: number;
  kingSafety: number;
  rookActivity: number;
  queenActivity: number;
  moveEfficiency: number;
}

export type DevelopmentMetricKey = keyof DevelopmentMetricScores;

export type DevelopmentHighlightedSquares = Record<
  DevelopmentMetricKey,
  string[]
>;

export interface DevelopmentSnapshot extends DevelopmentMetricScores {
  nodeId: string;
  ply: number;
  fen: string;
  score: number;

  minorPiecesDeveloped: number;
  minorPiecesAvailable: number;

  castled: boolean;
  rooksConnected: boolean;
  queenDeveloped: boolean;
  repeatedPieceMoves: number;

  // Separate board evidence for each Development metric.
  highlightedSquaresByMetric: DevelopmentHighlightedSquares;

  // Retained for compatibility with existing saved data.
  highlightedSquares: string[];

  explanation: string;
}
export interface DevelopmentAnalysis extends DevelopmentMetricScores {
  score: number;
  sampledPositions: number;
  completed: boolean;
  completionPly: number | null;

  minorPiecesDeveloped: number;
  minorPiecesAvailable: number;

  castled: boolean;
  rooksConnected: boolean;
  queenDeveloped: boolean;
  repeatedPieceMoves: number;

  timeline: DevelopmentSnapshot[];
}

export type TacticalColor = "w" | "b";

export const MOTIF_LABELS = {
  fork: "Fork",
  pin: "Pin",
  skewer: "Skewer",
  discoveredAttack: "Discovered attack",
  deflection: "Deflection",
  overloadedDefender: "Overloaded defender",
  zwischenzug: "Zwischenzug",
  removingDefender: "Removing the defender",
} as const;

export type TacticalMotif = keyof typeof MOTIF_LABELS;

export interface MotifEvidence {
  kind: TacticalMotif;
  line: "best" | "played" | "reply";
  squares: string[];
  explanation: string;
}

export type TacticalEventType =
  | "offensive"
  | "defensive"
  | "accuracy"
  | "punishment";

export interface TacticalPlayEvent {
  motifs?: MotifEvidence[];
  nodeId: string;
  fen: string;
  ply: number;
  color: TacticalColor;
  type: TacticalEventType;

  // Percentage of expected points retained.
  score: number;

  bestMoveUci: string;
  playedMoveUci: string;

  bestLineUci: string[];
  playedLineUci: string[];

  bestExpectedPoints: number;
  playedExpectedPoints: number;
  evaluationLoss: number;

  missedOpportunity: boolean;
  playedBestMove: boolean;
  description: string;
}
export interface TacticalPlayAnalysis {
  // null means there were no measurable tactical opportunities.
  score: number | null;

  opportunities: number;
  successful: number;
  missed: number;
  defensiveResources: number;
  tacticalErrors: number;

  offensive: number | null;
  defensive: number | null;
  accuracy: number | null;
  punishment: number | null;

  sampledPositions: number;
  events: TacticalPlayEvent[];
}
export interface ExchangeQualityAnalysis {
  score?: number;
  totalExchanges: number;
  favorable: number;
  equal: number;
  unfavorable: number;
}

export interface PawnStructureAnalysis {
  score?: number;
  sampledPositions: number;
  doubledPawns: number;
  isolatedPawns: number;
  backwardPawns: number;
  passedPawns: number;
  connectedPawns: number;
  pawnIslands: number;
}

export interface GameMetricAnalysis {
  score?: number;
}

export interface GameAnalysisBreakdown {
    pieceActivity: PieceActivityAnalysis;
    tacticalPlay: TacticalPlayAnalysis;
    exchangeQuality: ExchangeQualityAnalysis;
    pawnStructure: PawnStructureAnalysis;
    kingSafety: Record<string, unknown>;
    positionalPlay: Record<string, unknown>;
    spaceControl: SpaceControlAnalysis;
development: DevelopmentAnalysis;
}

export const PAWN_STRUCTURE_FEATURES = [
  "doubledPawns",
  "isolatedPawns",
  "backwardPawns",
  "passedPawns",
  "connectedPawns",
  "pawnIslands",
] as const;
// ─── Move classification ─────────────────────────────────────

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "book";

// ─── Game phase ──────────────────────────────────────────────

export type GamePhase =
  | "opening"
  | "middlegame"
  | "endgame";


// ─── Review status ───────────────────────────────────────────

export type GameReviewStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

// ─── Classification counts ───────────────────────────────────

export type ClassificationCounts = Record<
  MoveClassification,
  number
>;

// ─── Phase statistics ────────────────────────────────────────

export interface PhaseReviewStats {
  accuracy: number;
  moveCount: number;
  counts: ClassificationCounts;
}

export interface PlayerPhaseReview {
  opening: PhaseReviewStats;
  middlegame: PhaseReviewStats;
  endgame: PhaseReviewStats;
}

// ─── Individual move review ──────────────────────────────────

export interface PuzzleComparison {
  move: string;
  score: number;
  alternative?: string;
  second?: number;
}

export interface GameReviewMove {
  puzzleChecks?: PuzzleComparison[];
  /** Expected points lost by choosing Stockfish's second move, on a 0–1 scale. */
  alternativeLoss?: number;
  nodeId: string;
  ply: number;
  classification: MoveClassification;

  // Phase of the position before this move.
  phase: GamePhase;

  // All evaluations use White's perspective, in centipawns.
  evaluationBeforeWhiteCp: number;
  evaluationAfterWhiteCp: number;

  // Expected-points loss from the mover's perspective.
  expectedPointsLoss: number;

  bestMoveUci: string;
  bestLineUci: string[];


  // Optional explanation of the identified mistake.
  mistakeExplanation?: string;
}

// ─── Player review ───────────────────────────────────────────

export interface PlayerReview {
  aiReport?: GameAIReport;
  accuracy: number;
  counts: ClassificationCounts;
  phases: PlayerPhaseReview;
  analysis: GameAnalysisBreakdown;
}

export type ReportPlayer = Omit<PlayerReview, "analysis"> & {
  analysis?: GameAnalysisBreakdown;
  puzzleNodeIds?: string[];
};

// ─── Pawn structure analysis ─────────────────────────────────

export type PawnStructureFeatureType =
  | "doubledPawns"
  | "isolatedPawns"
  | "backwardPawns"
  | "passedPawns"
  | "connectedPawns"
  | "pawnIslands";

export interface PawnStructureFeature {
  type: PawnStructureFeatureType;
  color: "white" | "black";
  squares: string[];
  description: string;
}

export interface PawnStructureSnapshot {
  // Game-tree node associated with this position.
  nodeId: string;

  ply: number;

  // FEN of the selected position.
  fen: string;

  features: PawnStructureFeature[];
}

// ─── Critical moments ────────────────────────────────────────

export interface CriticalMoment {
  nodeId: string;
  ply: number;

  // FEN before the critical move.
  // Loading this position allows the user to replay the move.
  fen: string;

  // Side whose turn it is in the FEN position.
  sideToMove: "white" | "black";

  // Move played from this position.
  moveUci: string;

  // Why this position is considered critical.
  reason: string;

  classification?: MoveClassification;

  evaluationBeforeWhiteCp: number;
  evaluationAfterWhiteCp: number;
}

// ─── AI game report ──────────────────────────────────────────

export interface GameAIReport {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  generatedAt: Date;
}

// ─── Complete game review document ───────────────────────────

export type ReviewSide = "white" | "black" | "study";

export interface GameReview {
  playerColor?: ReviewSide;
  reviewedAt?: Date;
  // Only reviews saved after trial expiry carry this restriction. Legacy reviews remain open.
  breakdownLocked?: boolean;
  openingName?: string;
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

  // Overall player statistics.
  white: PlayerReview;
  black: PlayerReview;

  // Detailed move-by-move analysis.
  moves: GameReviewMove[];

  // Selected positions with pawn structure information.
  pawnStructures: PawnStructureSnapshot[];

  // Important positions users can revisit.
  criticalMoments: CriticalMoment[];

  // Generated after the analysis data is available.
  aiReport?: GameAIReport;

  createdAt?: Date;
  updatedAt?: Date;
}

// ─── Save review input ───────────────────────────────────────

export interface SaveGameReviewInput {
  playerColor: ReviewSide;
  engineVersion: string;
  analysisVersion: number;
  depth: number;
  multiPV: number;

  whiteAccuracy: number;
  blackAccuracy: number;

  // Phase statistics for each player.
  whitePhases: PlayerPhaseReview;
  blackPhases: PlayerPhaseReview;

  moves: GameReviewMove[];
  whiteAnalysis: GameAnalysisBreakdown;
blackAnalysis: GameAnalysisBreakdown;

  pawnStructures: PawnStructureSnapshot[];
  criticalMoments: CriticalMoment[];

  aiReport?: GameAIReport;
}
