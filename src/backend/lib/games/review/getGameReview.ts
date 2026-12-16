
import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import { getMainline } from "@/backend/lib/games/getMainline";
import { createHash } from "node:crypto";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

interface AuthUser {
  userId: string;
}

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

const ANALYSIS_VERSION = 1;

export async function getGameReview(
  _request: Request,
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

    const gameData = game.toObject({
      flattenMaps: true,
    });

    const mainline = getMainline(gameData.nodes);
const currentSignature = createHash("sha256")
    .update(mainline.signaturePayload)
    .digest("hex");
    const review = await GameReview.findOne({
      gameId: game._id,
      userId: user.userId,
    }).lean();

    if (!review) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "not_found",
      });
    }

    if (review.mainlineSignature !== currentSignature) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "mainline_changed",
      });
    }

    if (review.analysisVersion !== ANALYSIS_VERSION) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "analysis_version_changed",
      });
    }

    if (review.status !== "completed") {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "incomplete",
      });
    }

    return NextResponse.json({
      review,
      needsAnalysis: false,
      reason: null,
    });
  } catch (error) {
    console.error("GET GAME REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to retrieve game review." },
      { status: 500 }
    );
  }
}
