import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { getAccess } from "@/backend/lib/access";
import { lockedReport } from "./reportAccess";
import { connectDB } from "@/backend/lib/mongodb";
import { getMainline } from "@/backend/lib/games/getMainline";
import { savedMotifs } from "./analysis/tactical-play/motifs";

import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import Puzzle from "@/backend/models/Puzzle";
import {
  ANALYSIS_VERSION,
  BASIC_REVIEW_DEPTH,
} from "@/backend/lib/game-review/config";
import type { ReviewPosition } from "@/types/game-review";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface AuthUser {
  userId: string;
}

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

// --------------------------------------------------
// GET GAME REVIEW
// --------------------------------------------------

export async function getGameReview(
  request: Request,
  user: AuthUser,
  context: RouteContext,
) {
  try {
    await connectDB();

    const { gameId } = await context.params;

    // ----------------------------------------------
    // VALIDATE GAME ID
    // ----------------------------------------------

    if (!mongoose.isValidObjectId(gameId)) {
      return NextResponse.json({ error: "Invalid game ID." }, { status: 400 });
    }

    // ----------------------------------------------
    // DETERMINE REQUESTED VIEW
    // ----------------------------------------------

    const searchParams = new URL(request.url).searchParams;
    const view = searchParams.get("view") ?? "summary";

    if (view !== "summary" && view !== "details") {
      return NextResponse.json(
        { error: "Invalid review view." },
        { status: 400 },
      );
    }

    // ----------------------------------------------
    // VERIFY GAME OWNERSHIP
    // ----------------------------------------------

    const game = await Game.findOne({
      _id: gameId,
      userId: user.userId,
    });

    if (!game) {
      return NextResponse.json({ error: "Game not found." }, { status: 404 });
    }

    // ----------------------------------------------
    // VERIFY MAINLINE SIGNATURE
    // ----------------------------------------------

    const gameData = game.toObject({
      flattenMaps: true,
    });

    const mainline = getMainline(gameData.nodes);

    const currentSignature = createHash("sha256")
      .update(mainline.signaturePayload)
      .digest("hex");

    // ----------------------------------------------
    // FETCH REVIEW
    // ----------------------------------------------

    const reviewQuery = GameReview.findOne({
      gameId: game._id,
      userId: user.userId,
    });

    // ----------------------------------------------
    // SUMMARY PROJECTION
    // ----------------------------------------------

    if (view === "summary") {
      reviewQuery.select({
        mainlineSignature: 1,
        analysisVersion: 1,
        depth: 1,
        playerColor: 1,
        status: 1,

        // Overall player performance.
        "white.accuracy": 1,
        "white.counts": 1,

        "black.accuracy": 1,
        "black.counts": 1,

        // Move information for the evaluation graph.
        "moves.nodeId": 1,
        "moves.ply": 1,
        "moves.bestMoveUci": 1,
        "moves.expectedPointsLoss": 1,
        "moves.mistakeExplanation": 1,
        "moves.classification": 1,
        "moves.evaluationBeforeWhiteCp": 1,
        "moves.evaluationAfterWhiteCp": 1,
      });
    }

    // Details view intentionally retrieves the full document.
    const review = await reviewQuery.lean();

    // ----------------------------------------------
    // CHECK REVIEW EXISTENCE
    // ----------------------------------------------

    if (!review) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "not_found",
      });
    }

    // ----------------------------------------------
    // CHECK MAINLINE SIGNATURE
    // ----------------------------------------------

    if (review.mainlineSignature !== currentSignature) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "mainline_changed",
      });
    }

    // ----------------------------------------------
    // CHECK ANALYSIS VERSION
    // ----------------------------------------------

    if (review.analysisVersion !== ANALYSIS_VERSION) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "analysis_version_changed",
      });
    }

    // ----------------------------------------------
    // CHECK REVIEW STATUS
    // ----------------------------------------------

    if (review.status !== "completed") {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "incomplete",
      });
    }

    // ----------------------------------------------
    // RETURN COMPLETE REVIEW
    // ----------------------------------------------

    const puzzleCount = review.playerColor && review.playerColor !== "study"
      ? await Puzzle.countDocuments({
          sourceGameId: game._id, source: "mistake", userId: user.userId,
          sideToMove: review.playerColor === "white" ? "w" : "b",
          isActive: true, verified: true, availableHouse: { $exists: true },
        })
      : 0;

    if (view === "details") {
      // Never retroactively lock a trial review. Members and devs can also open
      // reports they saved while limited.
      const locked = review.breakdownLocked && (await getAccess(user.userId)).limited;
      if (!locked) {
        for (const side of ["white", "black"] as const) {
          for (const event of review[side].analysis.tacticalPlay.events) {
            const prev = mainline.moves[event.ply - 2]?.move;
            event.motifs ??= savedMotifs(event, prev?.captured ? prev.to : undefined);
          }
        }
      }
      const positions: ReviewPosition[] = [
        { nodeId: "root", fen: mainline.startingFen, move: null },
        ...mainline.moves.map(({ nodeId, afterFen, move }) => ({
          nodeId,
          fen: afterFen,
          move: {
            from: move.from,
            to: move.to,
            color: move.color,
            piece: move.piece,
            san: move.san,
            promotion: move.promotion,
          },
        })),
      ];
      return NextResponse.json({
        review: { ...(locked ? lockedReport(review) : review), breakdownLocked: !!locked, positions, puzzleCount },
        needsAnalysis: false,
        reason: null,
      });
    }

    // ----------------------------------------------
    // RETURN LIGHTWEIGHT SUMMARY
    // ----------------------------------------------

    return NextResponse.json({
      review: {
        depth: review.depth ?? BASIC_REVIEW_DEPTH,
        playerColor: review.playerColor,
        puzzleCount,
        white: { accuracy: review.white.accuracy, counts: review.white.counts },
        black: { accuracy: review.black.accuracy, counts: review.black.counts },

        moves: review.moves.map((move) => ({
          nodeId: move.nodeId,
          ply: move.ply,
          bestMoveUci: move.bestMoveUci,
          expectedPointsLoss: move.expectedPointsLoss,
          mistakeExplanation: move.mistakeExplanation,
          classification: move.classification,

          evaluationBeforeWhiteCp: move.evaluationBeforeWhiteCp,

          evaluationAfterWhiteCp: move.evaluationAfterWhiteCp,
        })),
      },

      needsAnalysis: false,
      reason: null,
    });
  } catch (error) {
    console.error("GET GAME REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to retrieve game review." },
      { status: 500 },
    );
  }
}
