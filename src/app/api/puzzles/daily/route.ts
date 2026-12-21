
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

    // 1. Fetch today's puzzle directly from Lichess.
    const parsed = await fetchDailyPuzzle();

    const dateKey = getPuzzleDateKey();

    // 2. Check whether this puzzle was previously saved.
    // This is read-only. It does not create a Puzzle document.
    const savedPuzzle = await Puzzle.findOne({
      externalId: parsed.id,
      isActive: true,
    }).select("_id");

    // 3. Check whether this user completed today's puzzle.
    let completion = null;

    if (savedPuzzle) {
      const userProgress = await UserPuzzleProgress.findOne({
        userId: user.userId,
      });

      completion = userProgress?.dailyCompletions.find(
        (entry) =>
          entry.dateKey === dateKey &&
          entry.puzzleId.toString() ===
            savedPuzzle._id.toString(),
      ) ?? null;
    }

    // 4. Return the puzzle without saving anything.
    return NextResponse.json({
      id: parsed.id,

      // Only available if the puzzle was saved after completion.
      ...(savedPuzzle
        ? { _id: savedPuzzle._id.toString() }
        : {}),

      fen: parsed.fen,
      initialFen: parsed.initialFen,
      lastMove: parsed.lastMove,
      sideToMove: getPuzzleSideToMove(parsed.fen),

      rating: parsed.rating,
      themes: parsed.themes,
      plays: 0,

      solution: parsed.solution,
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
      { error: "Unable to fetch daily puzzle" },
      { status: 500 },
    );
  }
});
