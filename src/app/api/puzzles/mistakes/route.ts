
import { getAccess } from "@/backend/lib/access";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import {type QueryFilter} from "mongoose"

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import PuzzleModel from "@/backend/models/Puzzle";
import type { Puzzle } from "@/types/puzzle";

export const GET = withAuth(
  async (request: NextRequest, user) => {
    await connectDB();

    const { searchParams } = new URL(request.url);

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit")) || 20, 1),
      100,
    );

    const skip = Math.max(
      Number(searchParams.get("skip")) || 0,
      0,
    );

    const gameId = searchParams.get("gameId");

    if (gameId && !mongoose.isValidObjectId(gameId)) {
      return NextResponse.json(
        { success: false, message: "Invalid game ID" },
        { status: 400 },
      );
    }

    const filter: QueryFilter<Puzzle> = {
      source: "mistake",
      userId: new mongoose.Types.ObjectId(user.userId),
      isActive: true,
      personal: { $exists: true },
      verified: true,
      ...(gameId
        ? { sourceGameId: new mongoose.Types.ObjectId(gameId) }
        : {}),
    };

    const [puzzles, total, access] = await Promise.all([
      PuzzleModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      PuzzleModel.countDocuments(filter),
      getAccess(user.userId),
    ]);

    return NextResponse.json({
      success: true,
      puzzles: puzzles.map((puzzle) => access.limited ? { id: String(puzzle._id), rating: puzzle.rating, locked: true } : ({
        id: String(puzzle._id),
        title: puzzle.title ?? null,
        fen: puzzle.fen,
        initialFen: puzzle.initialFen,
        lastMove: puzzle.lastMove,
        sideToMove: puzzle.sideToMove,
        solution: puzzle.solutionMoves,
        rating: puzzle.rating,
        personal: puzzle.personal,
        difficulty: puzzle.difficulty,
        themes: puzzle.themes,
        classification: puzzle.classification ?? null,
        sourceGameId: puzzle.sourceGameId
          ? String(puzzle.sourceGameId)
          : null,
        sourceReviewId: puzzle.sourceReviewId
          ? String(puzzle.sourceReviewId)
          : null,
        sourceNodeId: puzzle.sourceNodeId ?? null,
        sourcePly: puzzle.sourcePly ?? null,
        playedMoveUci: puzzle.playedMoveUci ?? null,
        createdAt: puzzle.createdAt,
      })),
      pagination: {
        total,
        limit,
        skip,
        hasMore: skip + puzzles.length < total,
      },
    });
  },
);
