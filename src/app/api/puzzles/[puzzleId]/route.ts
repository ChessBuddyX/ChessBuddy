
import { NextResponse } from "next/server";
import mongoose, { type QueryFilter } from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import PuzzleModel from "@/backend/models/Puzzle";
import type { Puzzle } from "@/types/puzzle";

interface RouteContext {
  params: Promise<{
    puzzleId: string;
  }>;
}

export const GET = withAuth<[RouteContext]>(
  async (_request, user, context) => {
    await connectDB();

    const { puzzleId } = await context.params;

    const ownershipFilter: QueryFilter<Puzzle> = {
      isActive: true,
      $or: [
        { source: "library" },
        { source: "mistake", userId: user.userId },
      ],
    };

    let puzzle;

    if (mongoose.isValidObjectId(puzzleId)) {
      const filter: QueryFilter<Puzzle> = {
        _id: new mongoose.Types.ObjectId(puzzleId),
        ...ownershipFilter,
      };

      puzzle = await PuzzleModel.findOne(filter).lean();
    } else {
      const filter: QueryFilter<Puzzle> = {
        externalId: puzzleId,
        ...ownershipFilter,
      };

      puzzle = await PuzzleModel.findOne(filter).lean();
    }

    if (!puzzle) {
      return NextResponse.json(
        { success: false, message: "Puzzle not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      puzzle: {
        id: puzzle.externalId ?? String(puzzle._id),
        databaseId: String(puzzle._id),
        title: puzzle.title ?? null,
        fen: puzzle.fen,
        initialFen: puzzle.initialFen,
        lastMove: puzzle.lastMove,
        sideToMove: puzzle.sideToMove,
        solution: puzzle.solutionMoves,
        rating: puzzle.rating,
        plays: puzzle.plays,
        difficulty: puzzle.difficulty,
        themes: puzzle.themes,
        source: puzzle.source,
        personal: puzzle.personal,
        classification: puzzle.classification ?? null,
        sourceGameId: puzzle.sourceGameId
          ? String(puzzle.sourceGameId)
          : null,
        sourcePly: puzzle.sourcePly ?? null,
      },
    });
  },
);
