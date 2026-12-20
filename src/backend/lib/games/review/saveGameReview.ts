
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";

import { connectDB } from "@/backend/lib/mongodb";
import { getMainline } from "@/backend/lib/games/getMainline";
import { createHash } from "node:crypto";
import Game from "@/backend/models/Game";
import {
  type MoveClassification,
} from "@/types/game-review";

import GameReview from "@/backend/models/GameReview";
interface AuthUser {
  userId: string;
}

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

const classifications = [
  "brilliant",
  "great",
  "best",
  "book",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
] as const;

const reviewMoveSchema = z.object({
  nodeId: z.string().min(1),
  ply: z.number().int().positive(),

  classification: z.enum(classifications),

  evaluationBeforeWhiteCp: z.number(),
  evaluationAfterWhiteCp: z.number(),

  expectedPointsLoss: z.number().min(0).max(1),

  bestMoveUci: z.string().min(1),
  bestLineUci: z.array(z.string()),
});

const saveReviewSchema = z.object({
  mainlineSignature: z.string().length(64),

  engineVersion: z.string().min(1).max(100),
  analysisVersion: z.number().int().positive(),

  depth: z.number().int().positive(),
  multiPV: z.number().int().positive(),

  whiteAccuracy: z.number().min(0).max(100),
  blackAccuracy: z.number().min(0).max(100),

  moves: z.array(reviewMoveSchema),
});

function createEmptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    book: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

export async function saveGameReview(
  request: Request,
  user: AuthUser,
  context: RouteContext
) {
  try {
    await connectDB();

    const { gameId } = await context.params;

    if (!mongoose.isValidObjectId(gameId)) {
      return NextResponse.json(
        { error: "Invalid game ID." },
        { status: 400 }
      );
    }

    const game = await Game.findOne({
      _id: gameId,
      userId: user.userId,
    });

    if (!game) {
      return NextResponse.json(
        { error: "Game not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = saveReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid review data.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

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
        { status: 409 }
      );
    }

    if (data.moves.length !== mainline.moves.length) {
      return NextResponse.json(
        {
          error: "Review move count does not match the game mainline.",
        },
        { status: 400 }
      );
    }

    const whiteCounts = createEmptyCounts();
    const blackCounts = createEmptyCounts();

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
          { status: 400 }
        );
      }

      if (actualMove.move.color === "w") {
        whiteCounts[reviewedMove.classification]++;
      } else {
        blackCounts[reviewedMove.classification]++;
      }
    }

    const moves = data.moves.map((move) => ({
      nodeId: move.nodeId,
      ply: move.ply,
      classification: move.classification,
      evaluationBeforeWhiteCp: move.evaluationBeforeWhiteCp,
      evaluationAfterWhiteCp: move.evaluationAfterWhiteCp,
      expectedPointsLoss: move.expectedPointsLoss,
      bestMoveUci: move.bestMoveUci,
      bestLineUci: move.bestLineUci,
    }));

    const review = await GameReview.findOneAndUpdate(
      {
        gameId: game._id,
        userId: user.userId,
      },
      {
        $set: {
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
          },

          black: {
            accuracy: data.blackAccuracy,
            counts: blackCounts,
          },

          moves,
        },
        $unset: {
          failureReason: 1,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return NextResponse.json({
      success: true,
      review,
    });
  } catch (error) {
    console.error("SAVE GAME REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to save game review." },
      { status: 500 }
    );
  }
}
