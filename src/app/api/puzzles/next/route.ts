
import { NextResponse } from "next/server";
import type { Types } from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";

import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";

import { getPuzzleSideToMove } from "@/backend/lib/puzzles/puzzleApi";

import Puzzle from "@/backend/models/Puzzle";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

const PRACTICE_BATCH_SIZE = 10;
const LICHESS_REQUEST_TIMEOUT_MS = 30_000;

interface PracticePuzzleResponse {
  id: string;
  databaseId: string;
  initialFen: string;
  fen: string;
  rating: number;
  themes: string[];
  plays: number;
  solution: string[];
  initialPly: number;
  lastMove: {
    from: string;
    to: string;
  } | null;
  completed: boolean;
}

function isLichessPuzzleResponse(
  value: unknown,
): value is LichessPuzzleResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("game" in value) || !("puzzle" in value)) {
    return false;
  }

  const game = value.game;
  const puzzle = value.puzzle;

  if (
    typeof game !== "object" ||
    game === null ||
    !("pgn" in game) ||
    typeof game.pgn !== "string"
  ) {
    return false;
  }

  if (typeof puzzle !== "object" || puzzle === null) {
    return false;
  }

  return (
    "id" in puzzle &&
    typeof puzzle.id === "string" &&
    "rating" in puzzle &&
    typeof puzzle.rating === "number" &&
    "themes" in puzzle &&
    Array.isArray(puzzle.themes) &&
    puzzle.themes.every(
      (theme: unknown) => typeof theme === "string",
    ) &&
    "plays" in puzzle &&
    typeof puzzle.plays === "number" &&
    "solution" in puzzle &&
    Array.isArray(puzzle.solution) &&
    puzzle.solution.length > 0 &&
    puzzle.solution.every(
      (move: unknown) => typeof move === "string",
    ) &&
    "initialPly" in puzzle &&
    typeof puzzle.initialPly === "number"
  );
}

async function fetchLichessBatch(): Promise<LichessPuzzleResponse[]> {
  const token = process.env.LICHESS_API_TOKEN?.trim();

  if (!token) {
    throw new Error("LICHESS_API_TOKEN is not configured.");
  }

  const response = await fetch(
    `https://lichess.org/api/puzzle/batch/mix?nb=${PRACTICE_BATCH_SIZE}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "Chessmind/1.0 (https://yuggupta.space)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(LICHESS_REQUEST_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    const responseBody = await response.text();

    console.error("Lichess batch request failed:", {
      status: response.status,
      statusText: response.statusText,
      body: responseBody.slice(0, 2000),
    });

    throw new Error(
      `Lichess batch request failed with status ${response.status}.`,
    );
  }

  const payload: unknown = await response.json();

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("puzzles" in payload) ||
    !Array.isArray(payload.puzzles)
  ) {
    throw new Error("Invalid Lichess batch response.");
  }

  const validPuzzles = payload.puzzles.filter(
    isLichessPuzzleResponse,
  );

  const uniquePuzzles = Array.from(
    new Map(
      validPuzzles.map((puzzle) => [
        puzzle.puzzle.id,
        puzzle,
      ]),
    ).values(),
  );

  if (uniquePuzzles.length !== PRACTICE_BATCH_SIZE) {
    throw new Error(
      `Expected ${PRACTICE_BATCH_SIZE} unique valid puzzles, received ${uniquePuzzles.length}.`,
    );
  }

  return uniquePuzzles;
}

async function createOrReusePuzzle(
  rawPuzzle: LichessPuzzleResponse,
) {
  const parsed = parseLichessPuzzle(rawPuzzle);

  const savedPuzzle = await Puzzle.findOneAndUpdate(
    {
      externalId: parsed.id,
    },
    {
      $setOnInsert: {
        initialFen: parsed.initialFen,
        fen: parsed.fen,
        lastMove: parsed.lastMove,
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
      returnDocument: "after",
      upsert: true,
      setDefaultsOnInsert: true,
    },
  );

  if (!savedPuzzle) {
    throw new Error(`Unable to save Lichess puzzle ${parsed.id}.`);
  }

  return savedPuzzle;
}

async function getSavedPracticeBatch(
  puzzleIds: Types.ObjectId[],
  completedIds: Types.ObjectId[],
): Promise<PracticePuzzleResponse[]> {
  const puzzles = await Puzzle.find({
    _id: { $in: puzzleIds },
    isActive: true,
    source: "library",
  }).lean();

  const puzzleMap = new Map(
    puzzles.map((puzzle) => [
      puzzle._id.toString(),
      puzzle,
    ]),
  );

  const completedSet = new Set(
    completedIds.map((id) => id.toString()),
  );

  const orderedPuzzles: PracticePuzzleResponse[] = [];

  for (const puzzleId of puzzleIds) {
    const id = puzzleId.toString();
    const puzzle = puzzleMap.get(id);

    if (!puzzle || !puzzle.externalId) {
      throw new Error(
        `Practice queue integrity error: puzzle ${id} is missing or inactive.`,
      );
    }

    orderedPuzzles.push({
      id: puzzle.externalId,
      databaseId: id,
      initialFen: puzzle.initialFen ?? puzzle.fen,
      fen: puzzle.fen,
      rating: puzzle.rating,
      themes: puzzle.themes,
      plays: 0,
      solution: puzzle.solutionMoves,
      initialPly: 0,
      lastMove: puzzle.lastMove
        ? {
            from: puzzle.lastMove.from,
            to: puzzle.lastMove.to,
          }
        : null,
      completed: completedSet.has(id),
    });
  }

  return orderedPuzzles;
}

function hasUnfinishedPuzzles(
  puzzleIds: Types.ObjectId[],
  completedIds: Types.ObjectId[],
): boolean {
  const completedSet = new Set(
    completedIds.map((id) => id.toString()),
  );

  return puzzleIds.some(
    (id) => !completedSet.has(id.toString()),
  );
}

async function createBatchResponse(
  puzzleIds: Types.ObjectId[],
  completedIds: Types.ObjectId[],
  batchNumber: number,
  assignedAt: Date | null,
): Promise<NextResponse> {
  const puzzles = await getSavedPracticeBatch(
    puzzleIds,
    completedIds,
  );

  const completedCount = completedIds.filter((id) =>
    puzzleIds.some(
      (puzzleId) =>
        puzzleId.toString() === id.toString(),
    ),
  ).length;

  return NextResponse.json({
    success: true,
    batchNumber,
    assignedAt,
    puzzles,
    completedCount,
    totalCount: puzzleIds.length,
  });
}

export const GET = withAuth(async (_request, user) => {
  try {
    await connectDB();

    // Create the user's progress document if it does not exist.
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
          practiceQueue: {
            batchNumber: 0,
            puzzleIds: [],
            completedPuzzleIds: [],
            assignedAt: null,
          },
        },
      },
      {
        upsert: true,
      },
    );

    const progress = await UserPuzzleProgressModel.findOne({
      userId: user.userId,
    });

    if (!progress) {
      throw new Error("Unable to retrieve puzzle progress.");
    }

    const queue = progress.practiceQueue;
    const puzzleIds = queue.puzzleIds ?? [];
    const completedIds = queue.completedPuzzleIds ?? [];

    // If the current batch is unfinished, return it.
    if (hasUnfinishedPuzzles(puzzleIds, completedIds)) {
      return createBatchResponse(
        puzzleIds,
        completedIds,
        queue.batchNumber,
        queue.assignedAt,
      );
    }

    // All puzzles are completed. Fetch a new random batch.
    const rawPuzzles = await fetchLichessBatch();

    // Save or reuse all 10 puzzles.
    const savedPuzzles = await Promise.all(
      rawPuzzles.map(createOrReusePuzzle),
    );

    if (savedPuzzles.length !== PRACTICE_BATCH_SIZE) {
      throw new Error("Unable to save all 10 Practice puzzles.");
    }

    const newPuzzleIds = savedPuzzles.map(
      (puzzle) => puzzle._id,
    );

    const assignedAt = new Date();

    /*
     * ATOMIC COMPARE-AND-SWAP
     *
     * This update succeeds only if the user's queue still matches
     * the exact state we read before fetching the new batch.
     *
     * If another request has already assigned a batch, this
     * condition will no longer match.
     */
    const assignedProgress =
      await UserPuzzleProgressModel.findOneAndUpdate(
        {
          userId: user.userId,

          "practiceQueue.batchNumber": queue.batchNumber,

          "practiceQueue.puzzleIds": puzzleIds,

          "practiceQueue.completedPuzzleIds": completedIds,
        },
        {
          $set: {
            "practiceQueue.puzzleIds": newPuzzleIds,
            "practiceQueue.completedPuzzleIds": [],
            "practiceQueue.assignedAt": assignedAt,
          },
          $inc: {
            "practiceQueue.batchNumber": 1,
          },
        },
        {
          returnDocument: "after",
        },
      ).lean();

    // This request lost the race to another request.
    if (!assignedProgress) {
      const latestProgress =
        await UserPuzzleProgressModel.findOne({
          userId: user.userId,
        })
          .select("practiceQueue")
          .lean();

      if (!latestProgress) {
        throw new Error(
          "Unable to retrieve Practice progress after concurrent assignment.",
        );
      }

      const latestQueue = latestProgress.practiceQueue;
      const latestPuzzleIds = latestQueue.puzzleIds ?? [];
      const latestCompletedIds =
        latestQueue.completedPuzzleIds ?? [];

      // Return the batch assigned by the winning request.
      if (
        hasUnfinishedPuzzles(
          latestPuzzleIds,
          latestCompletedIds,
        )
      ) {
        console.info(
          "Another request assigned the Practice batch:",
          {
            userId: user.userId,
            batchNumber: latestQueue.batchNumber,
          },
        );

        return createBatchResponse(
          latestPuzzleIds,
          latestCompletedIds,
          latestQueue.batchNumber,
          latestQueue.assignedAt,
        );
      }

      // The queue changed, but no unfinished batch is available.
      return NextResponse.json(
        {
          success: false,
          message:
            "Your Practice queue changed. Please try loading Practice again.",
        },
        {
          status: 409,
        },
      );
    }

    console.info("Practice batch assigned successfully:", {
      userId: user.userId,
      batchNumber:
        assignedProgress.practiceQueue.batchNumber,
      puzzleCount: newPuzzleIds.length,
    });

    return createBatchResponse(
      newPuzzleIds,
      [],
      assignedProgress.practiceQueue.batchNumber,
      assignedAt,
    );
  } catch (error) {
    console.error("Practice batch API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load your Practice village.",
      },
      {
        status: 500,
      },
    );
  }
});
