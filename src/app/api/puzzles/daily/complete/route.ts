
import { recordActivity } from "@/backend/lib/access";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { getPuzzleDateKey } from "@/backend/lib/puzzles/puzzleApi";

import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";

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

      // 1. Validate request body.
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

      const userId = new mongoose.Types.ObjectId(user.userId);
      const puzzleObjectId = new mongoose.Types.ObjectId(puzzleId);
      const dateKey = getPuzzleDateKey();

      // 2. Fetch today's trusted Lichess puzzle.
      const dailyPuzzle = await fetchDailyPuzzle();

      // 3. Verify that the submitted database puzzle
      // actually represents today's Lichess puzzle.
      const puzzle = await Puzzle.findOne({
        _id: puzzleObjectId,
        externalId: dailyPuzzle.id,
        source: "library",
        isActive: true,
      }).lean();

      if (!puzzle) {
        return NextResponse.json(
          {
            success: false,
            message: "This puzzle is not today's daily puzzle",
          },
          { status: 404 },
        );
      }

      // 4. Validate the submitted solution against
      // the solution stored in MongoDB.
      const solutionMoves = puzzle.solutionMoves;

      const solved =
        moves.length === solutionMoves.length &&
        moves.every(
          (move, index) => move === solutionMoves[index],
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

      // 5. Ensure the user's progress document exists.
      await UserPuzzleProgressModel.updateOne(
        { userId },
        {
          $setOnInsert: {
            userId,
            dailyCompletions: [],
            journey: [],
            practiceQueue: { batchNumber: 0, puzzleIds: [], completedPuzzleIds: [], assignedAt: null },
            totalSolved: 0,
            totalAttempted: 0,
          },
        },
        { upsert: true },
      );

      // 6. Atomically save completion only once
      // for this user, date, and puzzle.
      const completedAt = new Date();

      const updateResult =
        await UserPuzzleProgressModel.updateOne(
          {
            userId,
            dailyCompletions: {
              $not: {
                $elemMatch: {
                  dateKey,
                  puzzleId: puzzleObjectId,
                },
              },
            },
          },
          {
            $push: {
              dailyCompletions: {
                dateKey,
                puzzleId: puzzleObjectId,
                completedAt,
              },
            },
          },
        );

      const alreadyCompleted =
        updateResult.modifiedCount === 0;

      // 7. Read the actual persisted completion.
      const userProgress =
        await UserPuzzleProgressModel.findOne(
          {
            userId,
            dailyCompletions: {
              $elemMatch: {
                dateKey,
                puzzleId: puzzleObjectId,
              },
            },
          },
          {
            dailyCompletions: {
              $elemMatch: {
                dateKey,
                puzzleId: puzzleObjectId,
              },
            },
          },
        ).lean();

      const completion =
        userProgress?.dailyCompletions?.[0];

      if (!completion) {
        return NextResponse.json(
          {
            success: false,
            message: "Unable to persist puzzle completion",
          },
          { status: 500 },
        );
      }

      await recordActivity(user.userId, dateKey);
      return NextResponse.json({
        success: true,
        solved: true,
        alreadyCompleted,
        message: alreadyCompleted
          ? "Daily puzzle already completed"
          : "Daily puzzle completed successfully",
        progress: {
          completed: true,
          completedAt: completion.completedAt.toISOString(),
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
