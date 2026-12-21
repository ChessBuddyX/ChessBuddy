import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";

import Puzzle from "@/backend/models/Puzzle";
import DailyPuzzleModel from "@/backend/models/DailyPuzzle";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

interface RouteContext {
  params: Promise<{
    puzzleId: string;
  }>;
}

interface CompletePuzzleBody {
  moves: string[];
}

export const POST = withAuth<[RouteContext]>(
  async (request: NextRequest, user, context) => {
    await connectDB();

    const { puzzleId } = await context.params;

    if (!mongoose.isValidObjectId(puzzleId)) {
      return NextResponse.json(
        { success: false, message: "Invalid puzzle ID" },
        { status: 400 },
      );
    }

    let body: CompletePuzzleBody;

    try {
      body = (await request.json()) as CompletePuzzleBody;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 },
      );
    }

    if (
      !Array.isArray(body.moves) ||
      body.moves.length === 0 ||
      !body.moves.every((move) => typeof move === "string")
    ) {
      return NextResponse.json(
        { success: false, message: "A valid moves array is required" },
        { status: 400 },
      );
    }

    const puzzle = await Puzzle.findOne({
      _id: puzzleId,
      isActive: true,
      $or: [
        { source: "library" },
        { source: "mistake", userId: user.userId },
      ],
    });

    if (!puzzle) {
      return NextResponse.json(
        { success: false, message: "Puzzle not found" },
        { status: 404 },
      );
    }

    const expectedMoves = puzzle.solutionMoves;

    const solved =
      body.moves.length === expectedMoves.length &&
      body.moves.every((move, index) => move === expectedMoves[index]);

    // Create the user's progress document if it doesn't exist.
    await UserPuzzleProgressModel.updateOne(
      { userId: user.userId },
      {
        $setOnInsert: {
          userId: user.userId,
          dailyCompletions: [],
          journey: [],
          totalSolved: 0,
          totalAttempted: 0,
        },
      },
      { upsert: true },
    );

    // Every submission counts as an attempt.
    // Only a fully correct solution increments totalSolved.
    await UserPuzzleProgressModel.updateOne(
      { userId: user.userId },
      {
        $inc: {
          totalAttempted: 1,
          ...(solved ? { totalSolved: 1 } : {}),
        },
      },
    );

    if (!solved) {
      return NextResponse.json({
        success: true,
        solved: false,
        message: "Incorrect solution",
      });
    }

    // Record completion only if this puzzle belongs to today's daily set.
    const dateKey = new Date().toISOString().slice(0, 10);

    const dailyAssignment = await DailyPuzzleModel.exists({
      dateKey,
      status: "published",
      "puzzles.puzzleId": puzzle._id,
    });

    if (dailyAssignment) {
      const alreadyCompleted =
        await UserPuzzleProgressModel.exists({
          userId: user.userId,
          dailyCompletions: {
            $elemMatch: {
              dateKey,
              puzzleId: puzzle._id,
            },
          },
        });

      if (!alreadyCompleted) {
        await UserPuzzleProgressModel.updateOne(
          { userId: user.userId },
          {
            $push: {
              dailyCompletions: {
                dateKey,
                puzzleId: puzzle._id,
                completedAt: new Date(),
              },
            },
          },
        );
      }
    }

    return NextResponse.json({
      success: true,
      solved: true,
      message: "Puzzle solved",
    });
  },
);