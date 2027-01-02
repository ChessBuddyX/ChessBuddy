
import type { Player } from "../developer/scope";
import { getAccess, LimitError, recordActivity, reviewDay, withQuota } from "@/backend/lib/access";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";

import { getMainline } from "@/backend/lib/games/getMainline";
import { connectDB } from "@/backend/lib/mongodb";
import { ADVANCED_LOCK_MESSAGE, ADVANCED_REVIEW_DEPTH, ANALYSIS_VERSION, REVIEW_DEPTHS } from "./config";
import { lockedReport } from "./reportAccess";
import { identifyOpening } from "@/backend/lib/openings/identifyOpening";
import { syncPersonalPuzzles } from "@/backend/lib/training/syncPersonalPuzzles";
import { changeReview } from "@/backend/lib/training/skillProfile";
import { puzzleChecksSchema } from "@/backend/lib/training/checkSchema";

import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

import {
  CLASSIFICATIONS,
  MOTIF_LABELS,
  PAWN_STRUCTURE_FEATURES,
  PHASES,
} from "@/types/game-review";

import type {
  MoveClassification,
} from "@/types/game-review";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

// --------------------------------------------------
// VALIDATION SCHEMAS
// --------------------------------------------------

const reviewMoveSchema = z.object({
  puzzleChecks: puzzleChecksSchema.optional(),
  alternativeLoss: z.number().min(0).max(1).optional(),
  nodeId: z.string().min(1),
  ply: z.number().int().positive(),

  classification: z.enum(CLASSIFICATIONS),

  phase: z.enum(PHASES),

  mistakeExplanation: z
    .string()
    .max(1000)
    .optional(),

  evaluationBeforeWhiteCp: z.number(),
  evaluationAfterWhiteCp: z.number(),

  expectedPointsLoss: z.number().min(0).max(1),

  bestMoveUci: z.string().min(1),
  bestLineUci: z.array(z.string()),
});

// --------------------------------------------------
// PHASE ACCURACY
// --------------------------------------------------

const phaseAccuracySchema = z.object({
  opening: z.object({
    accuracy: z.number().min(0).max(100),
  }),

  middlegame: z.object({
    accuracy: z.number().min(0).max(100),
  }),

  endgame: z.object({
    accuracy: z.number().min(0).max(100),
  }),
});

// --------------------------------------------------
// PIECE ACTIVITY ANALYSIS
// --------------------------------------------------

const pieceActivityAnalysisSchema = z.object({
  score: z.number().min(0).max(100).optional(),

  sampledPositions: z.number().int().min(0),

  mobility: z.number().min(0).max(100),

  squareControl: z.number().min(0).max(100),

  centralization: z.number().min(0).max(100),

  coordination: z.number().min(0).max(100),

  outposts: z.number().min(0).max(100),

  restriction: z.number().min(0).max(100),
});

// --------------------------------------------------
// TACTICAL PLAY ANALYSIS
// --------------------------------------------------

const tacticalPlayEventSchema = z.object({
  motifs: z.array(z.object({
    kind: z.enum(Object.keys(MOTIF_LABELS) as (keyof typeof MOTIF_LABELS)[]),
    line: z.enum(["best", "played", "reply"]),
    squares: z.array(z.string().regex(/^[a-h][1-8]$/)).min(1).max(16),
    explanation: z.string().min(1).max(500),
  })).max(24).optional(),
  nodeId: z.string().min(1),
  fen: z.string().min(1),

  ply: z.number().int().positive(),
  color: z.enum(["w", "b"]),

  type: z.enum([
    "offensive",
    "defensive",
    "accuracy",
    "punishment",
  ]),

  score: z.number().min(0).max(100),

  bestMoveUci: z.string().min(4).max(5),
  playedMoveUci: z.string().min(4).max(5),

  bestLineUci: z.array(z.string()),
  playedLineUci: z.array(z.string()),

  bestExpectedPoints: z.number().min(0).max(1),
  playedExpectedPoints: z.number().min(0).max(1),
  evaluationLoss: z.number().min(0).max(1),

  missedOpportunity: z.boolean(),
  playedBestMove: z.boolean(),
  description: z.string().min(1).max(500),
});

const tacticalPlayAnalysisSchema = z.object({
  score: z.number().min(0).max(100).nullable(),

  opportunities: z.number().int().min(0),
  successful: z.number().int().min(0),
  missed: z.number().int().min(0),
  defensiveResources: z.number().int().min(0),
  tacticalErrors: z.number().int().min(0),

  offensive: z.number().min(0).max(100).nullable(),
  defensive: z.number().min(0).max(100).nullable(),
  accuracy: z.number().min(0).max(100).nullable(),
  punishment: z.number().min(0).max(100).nullable(),

  sampledPositions: z.number().int().min(0),

  events: z.array(tacticalPlayEventSchema),
});

// --------------------------------------------------
// EXCHANGE QUALITY ANALYSIS
// --------------------------------------------------

const exchangeQualityAnalysisSchema = z.object({
  score: z.number().min(0).max(100).optional(),

  totalExchanges: z.number().int().min(0),

  favorable: z.number().int().min(0),

  equal: z.number().int().min(0),

  unfavorable: z.number().int().min(0),
});

// --------------------------------------------------
// PAWN STRUCTURE ANALYSIS
// --------------------------------------------------

const pawnStructureAnalysisSchema = z.object({
  score: z.number().min(0).max(100).optional(),

  sampledPositions: z.number().int().min(0),

  doubledPawns: z.number().int().min(0),

  isolatedPawns: z.number().int().min(0),

  backwardPawns: z.number().int().min(0),

  passedPawns: z.number().int().min(0),

  connectedPawns: z.number().int().min(0),

  pawnIslands: z.number().int().min(0),
});

// --------------------------------------------------
// OTHER GAME METRICS
// --------------------------------------------------

const gameMetricAnalysisSchema = z.object({
  score: z.number().min(0).max(100).optional(),
});

// --------------------------------------------------
// SPACE CONTROL ANALYSIS
// --------------------------------------------------



const spaceControlPiecePairSchema = z.object({
  firstSquare: z.string().min(2).max(2),
  secondSquare: z.string().min(2).max(2),
});

const spaceControlEvidenceSchema = z.object({
  controlledSquares: z.array(z.string().min(2).max(2)),
  stableSquares: z.array(z.string().min(2).max(2)),
  contestedSquares: z.array(z.string().min(2).max(2)),

  unstableFriendlyPieces: z.array(z.string().min(2).max(2)),
  defendedFriendlyPieces: z.array(z.string().min(2).max(2)),
  attackedFriendlyPieces: z.array(z.string().min(2).max(2)),

  connectedPiecePairs: z.array(spaceControlPiecePairSchema),
  isolatedPieces: z.array(z.string().min(2).max(2)),

  advancedPawns: z.array(z.string().min(2).max(2)),
  supportedAdvancedPawns: z.array(z.string().min(2).max(2)),
  unsupportedAdvancedPawns: z.array(z.string().min(2).max(2)),
  passedPawns: z.array(z.string().min(2).max(2)),

  pressuredOpponentPieces: z.array(z.string().min(2).max(2)),
});

const spaceControlSnapshotSchema = z.object({
  nodeId: z.string().min(1),
  ply: z.number().int().min(0),
  fen: z.string().min(1),

  score: z.number().min(0).max(100),
  centralControl: z.number().min(0).max(100),
  territoryControl: z.number().min(0).max(100),
  pawnSpace: z.number().min(0).max(100),
  opponentRestriction: z.number().min(0).max(100),

  evidence: spaceControlEvidenceSchema,
});

const spaceControlAnalysisSchema = z.object({
  score: z.number().min(0).max(100),
  centralControl: z.number().min(0).max(100),
  territoryControl: z.number().min(0).max(100),
  pawnSpace: z.number().min(0).max(100),
  opponentRestriction: z.number().min(0).max(100),

  sampledPositions: z.number().int().min(0),
  timeline: z.array(spaceControlSnapshotSchema),
});


// --------------------------------------------------
// DEVELOPMENT ANALYSIS
// --------------------------------------------------

const developmentSnapshotSchema = z.object({
  nodeId: z.string().min(1),
  ply: z.number().int().min(0),
  fen: z.string().min(1),

  score: z.number().min(0).max(100),

  minorDevelopment: z.number().min(0).max(100),
  kingSafety: z.number().min(0).max(100),
  rookActivity: z.number().min(0).max(100),
  queenActivity: z.number().min(0).max(100),
  moveEfficiency: z.number().min(0).max(100),

  minorPiecesDeveloped: z.number().int().min(0),
  minorPiecesAvailable: z.number().int().min(0),

  castled: z.boolean(),
  rooksConnected: z.boolean(),
  queenDeveloped: z.boolean(),
  repeatedPieceMoves: z.number().int().min(0),

  highlightedSquares: z.array(
    z.string().regex(/^[a-h][1-8]$/),
  ),
  highlightedSquaresByMetric: z.object({
  minorDevelopment: z.array(
    z.string().regex(/^[a-h][1-8]$/),
  ),
  kingSafety: z.array(
    z.string().regex(/^[a-h][1-8]$/),
  ),
  rookActivity: z.array(
    z.string().regex(/^[a-h][1-8]$/),
  ),
  queenActivity: z.array(
    z.string().regex(/^[a-h][1-8]$/),
  ),
  moveEfficiency: z.array(
    z.string().regex(/^[a-h][1-8]$/),
  ),
}),

  explanation: z.string().min(1).max(1000),
});

const developmentAnalysisSchema = z.object({
  score: z.number().min(0).max(100),
  sampledPositions: z.number().int().min(0),
  completed: z.boolean(),
  completionPly: z.number().int().min(0).nullable(),

  minorDevelopment: z.number().min(0).max(100),
  kingSafety: z.number().min(0).max(100),
  rookActivity: z.number().min(0).max(100),
  queenActivity: z.number().min(0).max(100),
  moveEfficiency: z.number().min(0).max(100),

  minorPiecesDeveloped: z.number().int().min(0),
  minorPiecesAvailable: z.number().int().min(0),

  castled: z.boolean(),
  rooksConnected: z.boolean(),
  queenDeveloped: z.boolean(),
  repeatedPieceMoves: z.number().int().min(0),

  timeline: z.array(developmentSnapshotSchema),
});
// --------------------------------------------------
// COMPLETE GAME ANALYSIS BREAKDOWN
// --------------------------------------------------

const gameAnalysisBreakdownSchema = z.object({
  pieceActivity: pieceActivityAnalysisSchema,

  tacticalPlay: tacticalPlayAnalysisSchema,

  exchangeQuality: exchangeQualityAnalysisSchema,

  pawnStructure: pawnStructureAnalysisSchema,

  kingSafety: gameMetricAnalysisSchema,

  positionalPlay: gameMetricAnalysisSchema,

  spaceControl: spaceControlAnalysisSchema,

  development: developmentAnalysisSchema,
});

// --------------------------------------------------
// PAWN STRUCTURE SNAPSHOTS
// --------------------------------------------------

const pawnStructureFeatureSchema = z.object({
  type: z.enum(PAWN_STRUCTURE_FEATURES),

  color: z.enum(["white", "black"]),

  squares: z.array(z.string()),

  description: z.string().min(1).max(500),
});

const pawnStructureSnapshotSchema = z.object({
  nodeId: z.string().min(1),

  ply: z.number().int().min(0),

  fen: z.string().min(1),

  features: z.array(pawnStructureFeatureSchema),
});

// --------------------------------------------------
// CRITICAL MOMENTS
// --------------------------------------------------

const criticalMomentSchema = z.object({
  nodeId: z.string().min(1),

  ply: z.number().int().positive(),

  fen: z.string().min(1),

  sideToMove: z.enum(["white", "black"]),

  moveUci: z.string().min(1),

  reason: z.string().min(1).max(500),

  classification: z
    .enum(CLASSIFICATIONS)
    .optional(),

  evaluationBeforeWhiteCp: z.number(),

  evaluationAfterWhiteCp: z.number(),
});

// --------------------------------------------------
// AI REPORT
// --------------------------------------------------

const aiReportSchema = z.object({
  summary: z.string().min(1).max(2000),

  strengths: z.array(z.string()),

  weaknesses: z.array(z.string()),

  recommendations: z.array(z.string()),

  generatedAt: z.coerce.date(),
});

// --------------------------------------------------
// COMPLETE SAVE REVIEW SCHEMA
// --------------------------------------------------

const saveReviewSchema = z.object({
  playerColor: z.enum(["white", "black", "study"]),
  mainlineSignature: z.string().length(64),

  engineVersion: z.string().min(1).max(100),

  analysisVersion: z.number().int().positive(),

  depth: z.literal(REVIEW_DEPTHS),

  multiPV: z.number().int().positive(),

  whiteAccuracy: z.number().min(0).max(100),

  blackAccuracy: z.number().min(0).max(100),

  whitePhases: phaseAccuracySchema,

  blackPhases: phaseAccuracySchema,

  whiteAnalysis: gameAnalysisBreakdownSchema,

  blackAnalysis: gameAnalysisBreakdownSchema,

  moves: z.array(reviewMoveSchema),

  pawnStructures: z
    .array(pawnStructureSnapshotSchema)
    .default([]),

  criticalMoments: z
    .array(criticalMomentSchema)
    .default([]),

  aiReport: aiReportSchema.optional(),
});

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function createEmptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    book: 0,
  };
}

function createEmptyPhaseStats() {
  return {
    accuracy: 0,
    moveCount: 0,
    counts: createEmptyCounts(),
  };
}

function createEmptyPlayerPhases() {
  return {
    opening: createEmptyPhaseStats(),
    middlegame: createEmptyPhaseStats(),
    endgame: createEmptyPhaseStats(),
  };
}

// --------------------------------------------------
// SAVE GAME REVIEW
// --------------------------------------------------

export async function saveGameReview(
  request: Request,
  user: Player,
  context: RouteContext,
) {
  try {
    await connectDB();

    const { gameId } = await context.params;

    // ------------------------------------------
    // VALIDATE GAME ID
    // ------------------------------------------

    if (!mongoose.isValidObjectId(gameId)) {
      return NextResponse.json(
        { error: "Invalid game ID." },
        { status: 400 },
      );
    }

    // ------------------------------------------
    // VERIFY GAME OWNERSHIP
    // ------------------------------------------

    const game = await Game.findOne({
      _id: gameId,
      userId: user.userId,
    });

    if (!game) {
      return NextResponse.json(
        { error: "Game not found." },
        { status: 404 },
      );
    }

    // ------------------------------------------
    // VALIDATE REQUEST BODY
    // ------------------------------------------

    const body = await request.json();

    const parsed = saveReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid review data.",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const access = await getAccess(user);
    if (access.limited && data.depth === ADVANCED_REVIEW_DEPTH) {
      return NextResponse.json({ error: ADVANCED_LOCK_MESSAGE, message: ADVANCED_LOCK_MESSAGE }, { status: 403 });
    }

    // ------------------------------------------
    // VERIFY MAINLINE SIGNATURE
    // ------------------------------------------

    const gameData = game.toObject({
      flattenMaps: true,
    });

    const mainline = getMainline(gameData.nodes);

    const currentSignature = createHash("sha256")
      .update(mainline.signaturePayload)
      .digest("hex");

    if (data.mainlineSignature !== currentSignature) {
      return NextResponse.json(
        {
          error: "The game's mainline has changed.",
          code: "MAINLINE_CHANGED",
        },
        { status: 409 },
      );
    }

    // ------------------------------------------
    // VERIFY MOVE COUNT
    // ------------------------------------------

    if (data.moves.length !== mainline.moves.length) {
      return NextResponse.json(
        {
          error: "Review move count does not match the game mainline.",
        },
        { status: 400 },
      );
    }

    // ------------------------------------------
    // INITIALIZE STATISTICS
    // ------------------------------------------

    const whiteCounts = createEmptyCounts();
    const blackCounts = createEmptyCounts();

    const whitePhases = createEmptyPlayerPhases();
    const blackPhases = createEmptyPlayerPhases();

    // ------------------------------------------
    // VERIFY MOVES AND CALCULATE COUNTS
    // ------------------------------------------

    for (let i = 0; i < mainline.moves.length; i++) {
      const actualMove = mainline.moves[i];
      const reviewedMove = data.moves[i];

      if (
        reviewedMove.nodeId !== actualMove.nodeId ||
        reviewedMove.ply !== actualMove.ply
      ) {
        return NextResponse.json(
          {
            error: "Review moves do not match the game mainline.",
            invalidPly: reviewedMove.ply,
          },
          { status: 400 },
        );
      }

      const isWhite = actualMove.move.color === "w";

      const playerCounts = isWhite
        ? whiteCounts
        : blackCounts;

      const playerPhases = isWhite
        ? whitePhases
        : blackPhases;

      // Overall classification counts.
      playerCounts[reviewedMove.classification]++;

      // Phase-specific statistics.
      const phaseStats = playerPhases[reviewedMove.phase];

      phaseStats.moveCount++;

      phaseStats.counts[reviewedMove.classification]++;
    }

    // ------------------------------------------
    // APPLY PHASE ACCURACY
    // ------------------------------------------

    const phaseAccuracyByColor = {
      white: data.whitePhases,
      black: data.blackPhases,
    };

    const playerPhasesByColor = {
      white: whitePhases,
      black: blackPhases,
    };

    for (const color of ["white", "black"] as const) {
      for (const phase of PHASES) {
        playerPhasesByColor[color][phase].accuracy =
          playerPhasesByColor[color][phase].moveCount > 0
            ? phaseAccuracyByColor[color][phase].accuracy
            : 0;
      }
    }

    // ------------------------------------------
    // PREPARE MOVES FOR DATABASE
    // ------------------------------------------

    const moves = data.moves.map((move) => ({
      puzzleChecks: move.puzzleChecks,
      alternativeLoss: move.alternativeLoss,
      nodeId: move.nodeId,
      ply: move.ply,
      classification: move.classification,
      phase: move.phase,
      mistakeExplanation: move.mistakeExplanation,

      evaluationBeforeWhiteCp: move.evaluationBeforeWhiteCp,
      evaluationAfterWhiteCp: move.evaluationAfterWhiteCp,

      expectedPointsLoss: move.expectedPointsLoss,

      bestMoveUci: move.bestMoveUci,
      bestLineUci: move.bestLineUci,
    }));

    // ------------------------------------------
    // PREPARE REVIEW UPDATE
    // ------------------------------------------

    const updateSet: Record<string, unknown> = {
      playerColor: data.playerColor,
      breakdownLocked: access.limited,
      reviewedAt: new Date(),
      openingName: identifyOpening(mainline.positions.map((fen) => ({ fen })))?.name
        || game.metadata?.opening || null,
      mainlineSignature: currentSignature,

      engineVersion: data.engineVersion,
      analysisVersion: data.analysisVersion,

      depth: data.depth,
      multiPV: data.multiPV,

      status: "completed",

      analyzedPositions: mainline.positions.length,
      totalPositions: mainline.positions.length,

      white: {
        accuracy: data.whiteAccuracy,
        counts: whiteCounts,
        phases: whitePhases,
        analysis: data.whiteAnalysis,
      },

      black: {
        accuracy: data.blackAccuracy,
        counts: blackCounts,
        phases: blackPhases,
        analysis: data.blackAnalysis,
      },

      moves,

      pawnStructures: data.pawnStructures,

      criticalMoments: data.criticalMoments,
    };

    // Only save the AI report when one was supplied.
    if (data.aiReport) {
      updateSet.aiReport = data.aiReport;
    }

    // ------------------------------------------
    // SAVE REVIEW
    // ------------------------------------------

    const updateQuery: {
      $set: Record<string, unknown>;
      $unset: Record<string, 1>;
    } = {
      $set: updateSet,

      $unset: {
        failureReason: 1,
      },
    };

    // Remove an older report if this new review
    // has not generated its AI report yet.
    if (!data.aiReport) {
      updateQuery.$unset.aiReport = 1;
    }

    // Depth belongs to the result, never the lookup. Replace both players
    // and their coaching together only after the new analysis is complete.
    const review = await withQuota(user, "reviews", 1, async () => changeReview(user.userId, gameId, async () => GameReview.findOneAndUpdate(
      {
        gameId: game._id,
        userId: user.userId,
      },
      updateQuery,
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    )), undefined, access);

    if (!review || review.playerColor !== data.playerColor || !review.reviewedAt) {
      throw new Error("The review did not persist its training fields.");
    }
    const day = reviewDay(review);
    if (day && review.analysisVersion === ANALYSIS_VERSION) await recordActivity(user.userId, day);
    let training = null;
    if (review.playerColor) {
      try {
        training = await syncPersonalPuzzles(review, mainline, game.metadata);
      } catch (error) {
        // The dashboard can retry generation without repeating the engine search.
        console.error("Personal puzzle generation failed", error);
      }
    }
    return NextResponse.json({
      success: true, review: access.limited ? lockedReport(review.toObject()) : review, training,
    });
  } catch (error) {
    if (error instanceof LimitError) {
      return NextResponse.json({ error: error.message, message: error.message }, { status: error.statusCode });
    }
    console.error("SAVE GAME REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to save game review." },
      { status: 500 },
    );
  }
}
