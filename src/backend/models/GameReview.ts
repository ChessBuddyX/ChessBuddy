
import type {
  GameReview,
  GameReviewMove,
  ClassificationCounts,
  PhaseReviewStats,
  PlayerPhaseReview,
  PlayerReview,
  PawnStructureFeature,
  PawnStructureSnapshot,
  CriticalMoment,
  GameAIReport,
  PieceActivityAnalysis,
  TacticalPlayAnalysis,
  ExchangeQualityAnalysis,
  PawnStructureAnalysis,
  GameMetricAnalysis,
} from "@/types/game-review";
import type {
  TacticalPlayEvent,
  TacticalEventType,
  SpaceControlAnalysis,
  DevelopmentAnalysis,
  SpaceControlEvidence,
SpaceControlPiecePair,
  SpaceControlSnapshot,
  DevelopmentSnapshot,
} from "@/types/game-review";
import {
  CLASSIFICATIONS,
  PHASES,
  MOTIF_LABELS,
  PAWN_STRUCTURE_FEATURES,
} from "@/types/game-review";

import mongoose, {
  Schema,
  model,
  models,
} from "mongoose";

// --------------------------------------------------
// CLASSIFICATION COUNTS
// --------------------------------------------------

const classificationCountsSchema = new Schema<ClassificationCounts>(
  {
    brilliant: { type: Number, default: 0, min: 0 },
    great: { type: Number, default: 0, min: 0 },
    best: { type: Number, default: 0, min: 0 },
    good: { type: Number, default: 0, min: 0 },
    inaccuracy: { type: Number, default: 0, min: 0 },
    mistake: { type: Number, default: 0, min: 0 },
    blunder: { type: Number, default: 0, min: 0 },
    book: { type: Number, default: 0, min: 0 },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// PHASE STATISTICS
// --------------------------------------------------

const phaseReviewStatsSchema = new Schema<PhaseReviewStats>(
  {
    accuracy: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    moveCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    counts: {
      type: classificationCountsSchema,
      default: () => ({}),
    },
  },
  {
    _id: false,
  }
);

const playerPhaseReviewSchema = new Schema<PlayerPhaseReview>(
  {
    opening: {
      type: phaseReviewStatsSchema,
      default: () => ({}),
    },

    middlegame: {
      type: phaseReviewStatsSchema,
      default: () => ({}),
    },

    endgame: {
      type: phaseReviewStatsSchema,
      default: () => ({}),
    },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// GAME-WIDE ANALYSIS BREAKDOWN
// --------------------------------------------------

// Piece activity across sampled game positions

const pieceActivityAnalysisSchema = new Schema<PieceActivityAnalysis>(
  {
    score: {
      type: Number,
      min: 0,
      max: 100,
    },

    sampledPositions: {
      type: Number,
      default: 0,
      min: 0,
    },

    mobility: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    squareControl: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    centralization: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    coordination: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    outposts: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    restriction: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  {
    _id: false,
  }
);

// Tactical performance throughout the game

// --------------------------------------------------
// TACTICAL PLAY ANALYSIS
// --------------------------------------------------

const tacticalPlayEventSchema = new Schema<TacticalPlayEvent>(
  {
    motifs: {
      type: [new Schema({
        kind: { type: String, required: true, enum: Object.keys(MOTIF_LABELS) },
        line: { type: String, required: true, enum: ["best", "played", "reply"] },
        squares: [{ type: String, match: /^[a-h][1-8]$/ }],
        explanation: { type: String, required: true, maxlength: 500 },
      }, { _id: false })],
      default: undefined,
    },
    nodeId: {
      type: String,
      required: true,
    },

    fen: {
      type: String,
      required: true,
    },

    ply: {
      type: Number,
      required: true,
      min: 1,
    },

    color: {
      type: String,
      enum: ["w", "b"],
      required: true,
    },

    type: {
      type: String,
      enum: [
        "offensive",
        "defensive",
        "accuracy",
        "punishment",
      ] satisfies TacticalEventType[],
      required: true,
    },

    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    bestMoveUci: {
      type: String,
      required: true,
    },

    playedMoveUci: {
      type: String,
      required: true,
    },

    bestLineUci: {
      type: [String],
      default: [],
    },

    playedLineUci: {
      type: [String],
      default: [],
    },

    bestExpectedPoints: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },

    playedExpectedPoints: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },

    evaluationLoss: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },

    missedOpportunity: { type: Boolean, required: true },
    playedBestMove: {
      type: Boolean,
      required: true,
    },

    description: {
      type: String,
      required: true,
      maxlength: 500,
    },
  },
  {
    _id: false,
  },
);

const tacticalPlayAnalysisSchema =
  new Schema<TacticalPlayAnalysis>(
    {
      score: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      opportunities: {
        type: Number,
        default: 0,
        min: 0,
      },

      successful: {
        type: Number,
        default: 0,
        min: 0,
      },

      missed: {
        type: Number,
        default: 0,
        min: 0,
      },

      defensiveResources: {
        type: Number,
        default: 0,
        min: 0,
      },

      tacticalErrors: {
        type: Number,
        default: 0,
        min: 0,
      },

      offensive: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      defensive: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      accuracy: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      punishment: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      sampledPositions: {
        type: Number,
        default: 0,
        min: 0,
      },

      events: {
        type: [tacticalPlayEventSchema],
        default: [],
      },
    },
    {
      _id: false,
    }
  );
// Quality of exchanges made during the game

const exchangeQualityAnalysisSchema =
  new Schema<ExchangeQualityAnalysis>(
    {
      score: {
        type: Number,
        min: 0,
        max: 100,
      },

      totalExchanges: {
        type: Number,
        default: 0,
        min: 0,
      },

      favorable: {
        type: Number,
        default: 0,
        min: 0,
      },

      equal: {
        type: Number,
        default: 0,
        min: 0,
      },

      unfavorable: {
        type: Number,
        default: 0,
        min: 0,
      },
    },
    {
      _id: false,
    }
  );

// Pawn structure throughout the game

const pawnStructureAnalysisSchema =
  new Schema<PawnStructureAnalysis>(
    {
      score: {
        type: Number,
        min: 0,
        max: 100,
      },

      sampledPositions: {
        type: Number,
        default: 0,
        min: 0,
      },

      doubledPawns: {
        type: Number,
        default: 0,
        min: 0,
      },

      isolatedPawns: {
        type: Number,
        default: 0,
        min: 0,
      },

      backwardPawns: {
        type: Number,
        default: 0,
        min: 0,
      },

      passedPawns: {
        type: Number,
        default: 0,
        min: 0,
      },

      connectedPawns: {
        type: Number,
        default: 0,
        min: 0,
      },

      pawnIslands: {
        type: Number,
        default: 0,
        min: 0,
      },
    },
    {
      _id: false,
    }
  );

// Other game-wide performance metrics

const gameMetricAnalysisSchema = new Schema<GameMetricAnalysis>(
  {
    score: {
      type: Number,
      min: 0,
      max: 100,
    },
  },
  {
    _id: false,
  }
);




const spaceControlPiecePairSchema =
  new Schema<SpaceControlPiecePair>(
    {
      firstSquare: {
        type: String,
        required: true,
      },
      secondSquare: {
        type: String,
        required: true,
      },
    },
    { _id: false },
  );

const spaceControlEvidenceSchema =
  new Schema<SpaceControlEvidence>(
    {
      controlledSquares: {
        type: [String],
        default: [],
      },
      stableSquares: {
        type: [String],
        default: [],
      },
      contestedSquares: {
        type: [String],
        default: [],
      },
      unstableFriendlyPieces: {
        type: [String],
        default: [],
      },
      defendedFriendlyPieces: {
        type: [String],
        default: [],
      },
      attackedFriendlyPieces: {
        type: [String],
        default: [],
      },
      connectedPiecePairs: {
        type: [spaceControlPiecePairSchema],
        default: [],
      },
      isolatedPieces: {
        type: [String],
        default: [],
      },
      advancedPawns: {
        type: [String],
        default: [],
      },
      supportedAdvancedPawns: {
        type: [String],
        default: [],
      },
      unsupportedAdvancedPawns: {
        type: [String],
        default: [],
      },
      passedPawns: {
        type: [String],
        default: [],
      },
      pressuredOpponentPieces: {
        type: [String],
        default: [],
      },
    },
    { _id: false },
  );

const spaceControlSnapshotSchema =
  new Schema<SpaceControlSnapshot>(
    {
      nodeId: {
        type: String,
        required: true,
      },
      ply: {
        type: Number,
        required: true,
        min: 0,
      },
      fen: {
        type: String,
        required: true,
      },
      score: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      centralControl: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      territoryControl: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      pawnSpace: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      opponentRestriction: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      evidence: {
        type: spaceControlEvidenceSchema,
        required: true,
      },
    },
    { _id: false },
  );

const spaceControlAnalysisSchema =
  new Schema<SpaceControlAnalysis>(
    {
      score: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      centralControl: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      territoryControl: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      pawnSpace: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      opponentRestriction: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
      sampledPositions: {
        type: Number,
        required: true,
        min: 0,
      },
      timeline: {
        type: [spaceControlSnapshotSchema],
        default: [],
      },
    },
    { _id: false },
  );
const developmentHighlightedSquaresSchema = new Schema(
  {
    minorDevelopment: {
      type: [String],
      default: [],
    },
    kingSafety: {
      type: [String],
      default: [],
    },
    rookActivity: {
      type: [String],
      default: [],
    },
    queenActivity: {
      type: [String],
      default: [],
    },
    moveEfficiency: {
      type: [String],
      default: [],
    },
  },
  { _id: false },
);


const developmentSnapshotSchema = new Schema<DevelopmentSnapshot>(
  {
    nodeId: { type: String, required: true },
    ply: { type: Number, required: true, min: 0 },
    fen: { type: String, required: true },

    score: { type: Number, required: true, min: 0, max: 100 },

    minorDevelopment: { type: Number, required: true, min: 0, max: 100 },
    kingSafety: { type: Number, required: true, min: 0, max: 100 },
    rookActivity: { type: Number, required: true, min: 0, max: 100 },
    queenActivity: { type: Number, required: true, min: 0, max: 100 },
    moveEfficiency: { type: Number, required: true, min: 0, max: 100 },

    minorPiecesDeveloped: { type: Number, required: true, min: 0 },
    minorPiecesAvailable: { type: Number, required: true, min: 0 },

    castled: { type: Boolean, required: true },
    rooksConnected: { type: Boolean, required: true },
    queenDeveloped: { type: Boolean, required: true },
    repeatedPieceMoves: { type: Number, required: true, min: 0 },

    highlightedSquares: { type: [String], default: [] },
    highlightedSquaresByMetric: {
  type: developmentHighlightedSquaresSchema,
  required: true,
  default: () => ({}),
},
    explanation: { type: String, required: true },
  },
  { _id: false },
);

const developmentAnalysisSchema = new Schema<DevelopmentAnalysis>(
  {
    score: { type: Number, required: true, min: 0, max: 100 },
    sampledPositions: { type: Number, required: true, min: 0 },
    completed: { type: Boolean, required: true },
    completionPly: { type: Number, default: null, min: 0 },

    minorDevelopment: { type: Number, required: true, min: 0, max: 100 },
    kingSafety: { type: Number, required: true, min: 0, max: 100 },
    rookActivity: { type: Number, required: true, min: 0, max: 100 },
    queenActivity: { type: Number, required: true, min: 0, max: 100 },
    moveEfficiency: { type: Number, required: true, min: 0, max: 100 },

    minorPiecesDeveloped: { type: Number, required: true, min: 0 },
    minorPiecesAvailable: { type: Number, required: true, min: 0 },

    castled: { type: Boolean, required: true },
    rooksConnected: { type: Boolean, required: true },
    queenDeveloped: { type: Boolean, required: true },
    repeatedPieceMoves: { type: Number, required: true, min: 0 },

    timeline: { type: [developmentSnapshotSchema], default: [] },
  },
  { _id: false },
);
// Complete analysis breakdown for one player

const gameAnalysisBreakdownSchema = new Schema(
  {
    pieceActivity: {
      type: pieceActivityAnalysisSchema,
      default: () => ({}),
    },

    tacticalPlay: {
      type: tacticalPlayAnalysisSchema,
      default: () => ({}),
    },

    exchangeQuality: {
      type: exchangeQualityAnalysisSchema,
      default: () => ({}),
    },

    pawnStructure: {
      type: pawnStructureAnalysisSchema,
      default: () => ({}),
    },

    kingSafety: {
      type: gameMetricAnalysisSchema,
      default: () => ({}),
    },

    positionalPlay: {
      type: gameMetricAnalysisSchema,
      default: () => ({}),
    },

    spaceControl: {
      type: spaceControlAnalysisSchema,
      default: () => ({}),
    },

    development: {
      type: developmentAnalysisSchema,
      default: () => ({}),
    },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// FINAL AI REPORT
// --------------------------------------------------

const aiReportSchema = new Schema<GameAIReport>(
  {
    summary: {
      type: String,
      required: true,
      maxlength: 2000,
    },

    strengths: {
      type: [String],
      default: [],
    },

    weaknesses: {
      type: [String],
      default: [],
    },

    recommendations: {
      type: [String],
      default: [],
    },

    generatedAt: {
      type: Date,
      required: true,
    },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// PLAYER REVIEW
// --------------------------------------------------

const playerReviewSchema = new Schema<PlayerReview>(
  {
    aiReport: { type: aiReportSchema, default: undefined },
    accuracy: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    counts: {
      type: classificationCountsSchema,
      default: () => ({}),
    },

    phases: {
      type: playerPhaseReviewSchema,
      default: () => ({}),
    },

    analysis: {
      type: gameAnalysisBreakdownSchema,
      default: () => ({}),
    },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// INDIVIDUAL MOVE REVIEW
// --------------------------------------------------

const moveReviewSchema = new Schema<GameReviewMove>(
  {
    nodeId: {
      type: String,
      required: true,
    },

    ply: {
      type: Number,
      required: true,
      min: 1,
    },

    classification: {
      type: String,
      enum: CLASSIFICATIONS,
      required: true,
    },

    phase: {
      type: String,
      enum: PHASES,
      required: true,
    },

    alternativeLoss: { type: Number, min: 0, max: 1 },
    puzzleChecks: {
      type: [new Schema({ move: String, score: Number, alternative: String, second: Number }, { _id: false })],
      default: undefined,
    },
    mistakeExplanation: {
      type: String,
      maxlength: 1000,
    },

    evaluationBeforeWhiteCp: {
      type: Number,
      required: true,
    },

    evaluationAfterWhiteCp: {
      type: Number,
      required: true,
    },

    expectedPointsLoss: {
      type: Number,
      required: true,
      min: 0,
    },

    bestMoveUci: {
      type: String,
      required: true,
    },

    bestLineUci: {
      type: [String],
      default: [],
    },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// PAWN STRUCTURE SNAPSHOTS
// --------------------------------------------------

const pawnStructureFeatureSchema = new Schema<PawnStructureFeature>(
  {
    type: {
      type: String,
      enum: PAWN_STRUCTURE_FEATURES,
      required: true,
    },

    color: {
      type: String,
      enum: ["white", "black"],
      required: true,
    },

    squares: {
      type: [String],
      default: [],
    },

    description: {
      type: String,
      required: true,
      maxlength: 500,
    },
  },
  {
    _id: false,
  }
);

const pawnStructureSnapshotSchema =
  new Schema<PawnStructureSnapshot>(
    {
      nodeId: {
        type: String,
        required: true,
      },

      ply: {
        type: Number,
        required: true,
        min: 0,
      },

      fen: {
        type: String,
        required: true,
      },

      features: {
        type: [pawnStructureFeatureSchema],
        default: [],
      },
    },
    {
      _id: false,
    }
  );

// --------------------------------------------------
// CRITICAL MOMENTS
// --------------------------------------------------

const criticalMomentSchema = new Schema<CriticalMoment>(
  {
    nodeId: {
      type: String,
      required: true,
    },

    ply: {
      type: Number,
      required: true,
      min: 1,
    },

    fen: {
      type: String,
      required: true,
    },

    sideToMove: {
      type: String,
      enum: ["white", "black"],
      required: true,
    },

    moveUci: {
      type: String,
      required: true,
    },

    reason: {
      type: String,
      required: true,
      maxlength: 500,
    },

    classification: {
      type: String,
      enum: CLASSIFICATIONS,
    },

    evaluationBeforeWhiteCp: {
      type: Number,
      required: true,
    },

    evaluationAfterWhiteCp: {
      type: Number,
      required: true,
    },
  },
  {
    _id: false,
  }
);

// --------------------------------------------------
// MAIN GAME REVIEW
// --------------------------------------------------

const gameReviewSchema = new Schema<GameReview>(
  {
    playerColor: { type: String, enum: ["white", "black", "study"] },
    reviewedAt: Date,
    breakdownLocked: Boolean,
    openingName: String,
    gameId: {
      type: Schema.Types.ObjectId,
      ref: "Game",
      required: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    mainlineSignature: {
      type: String,
      required: true,
    },

    engineVersion: {
      type: String,
      required: true,
    },

    analysisVersion: {
      type: Number,
      required: true,
    },

    depth: {
      type: Number,
      required: true,
      min: 1,
    },

    multiPV: {
      type: Number,
      required: true,
      min: 1,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
      ],
      default: "pending",
      required: true,
    },

    analyzedPositions: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalPositions: {
      type: Number,
      default: 0,
      min: 0,
    },

    failureReason: {
      type: String,
      maxlength: 500,
    },

    white: {
      type: playerReviewSchema,
      default: () => ({}),
    },

    black: {
      type: playerReviewSchema,
      default: () => ({}),
    },

    moves: {
      type: [moveReviewSchema],
      default: [],
    },

    pawnStructures: {
      type: [pawnStructureSnapshotSchema],
      default: [],
    },

    criticalMoments: {
      type: [criticalMomentSchema],
      default: [],
    },

    aiReport: {
      type: aiReportSchema,
      default: undefined,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  }
);

// --------------------------------------------------
// INDEXES
// --------------------------------------------------

gameReviewSchema.index(
  { gameId: 1 },
  { unique: true }
);

gameReviewSchema.index({
  userId: 1,
  updatedAt: -1,
});
gameReviewSchema.index({ userId: 1, reviewedAt: -1 });
gameReviewSchema.index({ userId: 1, status: 1, analysisVersion: 1, reviewedAt: -1, _id: -1 });

// --------------------------------------------------
// MODEL
// --------------------------------------------------

// Dev reloads can leave an earlier compiled schema in Mongoose. Strict
// updates through that model silently discard the new training fields.
const cachedReview = models.GameReview?.schema;
if (cachedReview && ["playerColor", "reviewedAt", "breakdownLocked", "openingName", "moves.puzzleChecks", "white.analysis.tacticalPlay.events.motifs"]
  .some((path) => !cachedReview.path(path))) {
  mongoose.deleteModel("GameReview");
}

const GameReview =
  (models.GameReview as mongoose.Model<GameReview>) ||
  model<GameReview>("GameReview", gameReviewSchema);

export default GameReview;
