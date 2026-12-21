
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";

import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";

import { getPuzzleDateKey } from "@/backend/lib/puzzles/puzzleApi";

import Puzzle from "@/backend/models/Puzzle";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

interface CompleteDailyPuzzleBody {
  puzzleId: string;
  moves: string[];
}

function isCompleteDailyPuzzleBody(
  value: unknown,
): value is CompleteDailyPuzzleBody {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("puzzleId" in value) || !("moves" in value)) {
    return false;
  }

  return (
    typeof value.puzzleId === "string" &&
    mongoose.isValidObjectId(value.puzzleId) &&
    Array.isArray(value.moves) &&
    value.moves.length > 0 &&
    value.moves.every(
      (move: unknown) =>
        typeof move === "string" && move.length > 0,
    )
  );
}

async function fetchDailyPuzzle() {
  const response = await fetch(
    "https://lichess.org/api/puzzle/daily",
    {
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error("Failed to fetch daily puzzle from Lichess");
  }

  const data = (await response.json()) as LichessPuzzleResponse;

  return parseLichessPuzzle(data);
}

export const POST = withAuth(
  async (request: NextRequest, user) => {
    try {
      await connectDB();

      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid request body",
          },
          { status: 400 },
        );
      }

      if (!isCompleteDailyPuzzleBody(body)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid completion data",
          },
          { status: 400 },
        );
      }

      const { puzzleId, moves } = body;

      // Fetch today's trusted Lichess puzzle.
      const parsed = await fetchDailyPuzzle();

      const dateKey = getPuzzleDateKey();

      // Find the puzzle created by the daily GET route.
      const puzzle = await Puzzle.findOne({
        _id: puzzleId,
        externalId: parsed.id,
        source: "library",
        isActive: true,
      });

      if (!puzzle) {
        return NextResponse.json(
          {
            success: false,
            message: "Today's daily puzzle was not found",
          },
          { status: 404 },
        );
      }

      // Verify the complete solution using the trusted Lichess response.
      const solved =
        moves.length === parsed.solution.length &&
        moves.every(
          (move, index) => move === parsed.solution[index],
        );

      if (!solved) {
        return NextResponse.json(
          {
            success: false,
            solved: false,
            message: "The solution is incorrect",
          },
          { status: 400 },
        );
      }

      // Create the user's progress document if it doesn't exist.
      await UserPuzzleProgressModel.updateOne(
        {
          userId: user.userId,
        },
        {
          $setOnInsert: {
            userId: user.userId,
            dailyCompletions: [],
            journey: [],
            totalSolved: 0,
            totalAttempted: 0,
          },
        },
        {
          upsert: true,
        },
      );

      // Record daily completion exactly once.
      const result = await UserPuzzleProgressModel.updateOne(
        {
          userId: user.userId,
          dailyCompletions: {
            $not: {
              $elemMatch: {
                dateKey,
                puzzleId: puzzle._id,
              },
            },
          },
        },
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

      const alreadyCompleted = result.modifiedCount === 0;

      const userProgress = await UserPuzzleProgressModel.findOne({
        userId: user.userId,
      });

      const completion = userProgress?.dailyCompletions.find(
        (entry) =>
          entry.dateKey === dateKey &&
          entry.puzzleId.toString() === puzzle._id.toString(),
      );

      return NextResponse.json({
        success: true,
        solved: true,
        alreadyCompleted,
        message: alreadyCompleted
          ? "Daily puzzle already completed"
          : "Daily puzzle completed successfully",
        progress: {
          completed: Boolean(completion),
          completedAt: completion?.completedAt
            ? completion.completedAt.toISOString()
            : null,
        },
      });
    } catch (error) {
      console.error("Daily puzzle completion error:", error);

      return NextResponse.json(
        {
          success: false,
          message: "Unable to complete daily puzzle",
        },
        { status: 500 },
      );
    }
  },
);
