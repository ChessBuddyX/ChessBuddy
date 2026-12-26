
import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";

import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";

import {
  getPuzzleDateKey,
  getPuzzleSideToMove,
} from "@/backend/lib/puzzles/puzzleApi";

import Puzzle from "@/backend/models/Puzzle";
import UserPuzzleProgress from "@/backend/models/UserPuzzleProgress";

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

export const GET = withAuth(async (_request, user) => {
  try {
    await connectDB();

    const dateKey = getPuzzleDateKey();
    const parsed = await fetchDailyPuzzle();

    // Create the puzzle if it doesn't already exist.
    const puzzle = await Puzzle.findOneAndUpdate(
      {
        externalId: parsed.id,
      },
      {
        $set: { plays: parsed.plays, dailyKey: dateKey },
        $setOnInsert: {
          title: `Daily Puzzle - ${dateKey}`,
          fen: parsed.fen,
          initialFen: parsed.initialFen,
          sideToMove: getPuzzleSideToMove(parsed.fen),
          lastMove: parsed.lastMove,
          solutionMoves: parsed.solution,
          rating: parsed.rating,
          difficulty:
            parsed.rating < 1200
              ? "beginner"
              : parsed.rating < 1800
                ? "intermediate"
                : "advanced",
          themes: parsed.themes,
          source: "library",
          externalId: parsed.id,
          isActive: true,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        setDefaultsOnInsert: true,
      },
    );

    if (!puzzle) {
      throw new Error("Unable to retrieve daily puzzle");
    }

    // Find this user's completion for today's puzzle.
    const userProgress = await UserPuzzleProgress.findOne({
      userId: user.userId,
    }).lean();

    const completion =
      userProgress?.dailyCompletions.find(
        (entry) =>
          entry.dateKey === dateKey &&
          entry.puzzleId.toString() === puzzle._id.toString(),
      ) ?? null;

    return NextResponse.json({
      success: true,

      id: parsed.id,
      _id: puzzle._id.toString(),
      databaseId: puzzle._id.toString(),

      fen: puzzle.fen,
      initialFen: puzzle.initialFen,
      lastMove: puzzle.lastMove,
      sideToMove: puzzle.sideToMove,

      rating: puzzle.rating,
      themes: puzzle.themes,
      plays: parsed.plays,

      solution: puzzle.solutionMoves,
      initialPly: 0,

      progress: {
        completed: Boolean(completion),
        attempts: 0,
        hintsUsed: 0,
        completedAt: completion?.completedAt
          ? completion.completedAt.toISOString()
          : null,
      },
    });
  } catch (error) {
    console.error("Daily puzzle API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch daily puzzle",
      },
      { status: 500 },
    );
  }
});
