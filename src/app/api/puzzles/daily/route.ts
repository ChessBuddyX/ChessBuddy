import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";
import {
  getPuzzleDateKey,
  getPuzzleSideToMove,
  toLichessPuzzleResponse,
} from "@/backend/lib/puzzles/puzzleApi";

import Puzzle from "@/backend/models/Puzzle";
import DailyPuzzleModel from "@/backend/models/DailyPuzzle";

export async function GET() {
  try {
    await connectDB();

    const dateKey = getPuzzleDateKey();

    // 1. Return today's already-published puzzle, if available.
    const existingDaily = await DailyPuzzleModel.findOne({
      dateKey,
      status: "published",
    }).populate("puzzles.puzzleId");

    const existingPuzzle = existingDaily?.puzzles?.[0]?.puzzleId as
      | {
          _id: unknown;
          externalId?: string | null;
          fen: string;
          rating: number;
          themes: string[];
          solutionMoves: string[];
          sideToMove: "w" | "b";
          isActive: boolean;
        }
      | undefined;

    if (existingPuzzle && existingPuzzle.isActive) {
      // Fetch the original parsed data only when it is needed for
      // the current frontend's initialFen / lastMove fields.
      // The persisted puzzle itself remains the source of truth.
      return NextResponse.json({
        id: existingPuzzle.externalId ?? String(existingPuzzle._id),
        databaseId: String(existingPuzzle._id),
        fen: existingPuzzle.fen,
        rating: existingPuzzle.rating,
        themes: existingPuzzle.themes,
        plays: 0,
        solution: existingPuzzle.solutionMoves,
        initialPly: 0,
        lastMove: null,
      });
    }

    // 2. Fetch today's puzzle from Lichess.
    const response = await fetch("https://lichess.org/api/puzzle/daily", {
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Failed to fetch daily puzzle");
    }

    const data = (await response.json()) as LichessPuzzleResponse;
    const parsed = parseLichessPuzzle(data);

    // 3. Persist the puzzle once, using Lichess ID as its unique key.
    const savedPuzzle = await Puzzle.findOneAndUpdate(
      { externalId: parsed.id },
      {
        $setOnInsert: {
          fen: parsed.fen,
          sideToMove: getPuzzleSideToMove(parsed.fen),
          solutionMoves: parsed.solution,
          rating: parsed.rating,
          difficulty: "medium",
          themes: parsed.themes,
          source: "library",
          externalId: parsed.id,
          isActive: true,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    if (!savedPuzzle) {
      throw new Error("Unable to save daily puzzle");
    }

    // 4. Publish today's puzzle assignment.
    // The unique dateKey index prevents multiple daily documents.
    await DailyPuzzleModel.findOneAndUpdate(
      { dateKey },
      {
        $set: {
          puzzles: [
            {
              puzzleId: savedPuzzle._id,
              order: 0,
            },
          ],
          status: "published",
          publishedAt: new Date(),
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    return NextResponse.json(
      toLichessPuzzleResponse(parsed, String(savedPuzzle._id)),
    );
  } catch (error) {
    console.error("Daily puzzle API error:", error);

    return NextResponse.json(
      { error: "Unable to fetch daily puzzle" },
      { status: 500 },
    );
  }
}