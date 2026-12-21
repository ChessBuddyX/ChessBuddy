
import { randomUUID } from "crypto";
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
const GENERATION_LEASE_MS = 2 * 60 * 1000;
const LICHESS_REQUEST_TIMEOUT_MS = 30_000;

const WAIT_INTERVAL_MS = 500;

// Wait long enough for the current lease to expire, plus a buffer.
const MAX_WAIT_MS = GENERATION_LEASE_MS + 30_000;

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

type WaitResult =
  | { kind: "batch"; response: NextResponse }
  | { kind: "lock" }
  | null;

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

async function createOrReusePuzzle(
  rawPuzzle: LichessPuzzleResponse,
) {
  const parsed = parseLichessPuzzle(rawPuzzle);

  const savedPuzzle = await Puzzle.findOneAndUpdate(
    { externalId: parsed.id },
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

async function tryAcquireGenerationLock(
  userId: string,
  generationToken: string,
): Promise<boolean> {
  const now = new Date();

  const result =
    await UserPuzzleProgressModel.collection.updateOne(
      {
        userId,
        $or: [
          { "practiceQueue.generationLockUntil": null },
          {
            "practiceQueue.generationLockUntil": {
              $exists: false,
            },
          },
          {
            "practiceQueue.generationLockUntil": {
              $lte: now,
            },
          },
        ],
      },
      {
        $set: {
          "practiceQueue.generationToken": generationToken,
          "practiceQueue.generationLockUntil": new Date(
            now.getTime() + GENERATION_LEASE_MS,
          ),
        },
      },
    );

  return result.matchedCount === 1;
}

async function waitForGeneratedBatchOrLock(
  userId: string,
  generationToken: string,
): Promise<WaitResult> {
  const startedAt = Date.now();

  while (Date.now() - startedAt < MAX_WAIT_MS) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, WAIT_INTERVAL_MS);
    });

    const progress = await UserPuzzleProgressModel.findOne({
      userId,
    })
      .select("practiceQueue")
      .lean();

    if (!progress) {
      continue;
    }

    const queue = progress.practiceQueue;
    const puzzleIds = queue?.puzzleIds ?? [];
    const completedIds = queue?.completedPuzzleIds ?? [];

    // Another request has successfully generated and assigned a batch.
    if (hasUnfinishedPuzzles(puzzleIds, completedIds)) {
      const response = await createBatchResponse(
        puzzleIds,
        completedIds,
        queue.batchNumber,
        queue.assignedAt,
      );

      return {
        kind: "batch",
        response,
      };
    }

    // The previous owner may have failed. Try acquiring its expired lock.
    const acquired = await tryAcquireGenerationLock(
      userId,
      generationToken,
    );

    if (acquired) {
      console.info(
        "Practice generation lock acquired after waiting:",
        {
          userId,
          generationToken,
        },
      );

      return { kind: "lock" };
    }
  }

  return null;
}

export const GET = withAuth(async (_request, user) => {
  let generationToken: string | null = null;

  try {
    await connectDB();

    await UserPuzzleProgressModel.updateOne(
      { userId: user.userId },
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
            generationToken: null,
            generationLockUntil: null,
          },
        },
      },
      { upsert: true },
    );

    const progress = await UserPuzzleProgressModel.findOne({
      userId: user.userId,
    });

    if (!progress) {
      throw new Error("Unable to retrieve puzzle progress.");
    }

    const queue = progress.practiceQueue;
    const puzzleIds = queue?.puzzleIds ?? [];
    const completedIds = queue?.completedPuzzleIds ?? [];

    // Return the existing batch while it still has unfinished puzzles.
    if (hasUnfinishedPuzzles(puzzleIds, completedIds)) {
      return createBatchResponse(
        puzzleIds,
        completedIds,
        queue.batchNumber,
        queue.assignedAt,
      );
    }

    generationToken = randomUUID();

    // First attempt to acquire the generation lock.
    let lockAcquired = await tryAcquireGenerationLock(
      user.userId,
      generationToken,
    );

    if (!lockAcquired) {
      console.info(
        "Practice batch generation already in progress:",
        { userId: user.userId },
      );

      // Wait for the other request, but retry the lock after it expires.
      const waitResult = await waitForGeneratedBatchOrLock(
        user.userId,
        generationToken,
      );

      if (!waitResult) {
        generationToken = null;

        return NextResponse.json(
          {
            success: false,
            message:
              "Practice batch generation is taking longer than expected. Please try again.",
          },
          { status: 503 },
        );
      }

      if (waitResult.kind === "batch") {
        generationToken = null;
        return waitResult.response;
      }

      lockAcquired = true;
    }

    if (!lockAcquired) {
      throw new Error("Unable to acquire Practice generation lock.");
    }

    console.info("Practice generation lock acquired:", {
      userId: user.userId,
      generationToken,
    });

    // Fetch and save the next 10 puzzles.
    const rawPuzzles = await fetchLichessBatch();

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

    // Assign the batch only if this request still owns the lock.
    const assignmentResult =
      await UserPuzzleProgressModel.collection.updateOne(
        {
          userId: user.userId,
          "practiceQueue.generationToken": generationToken,
        },
        {
          $set: {
            "practiceQueue.puzzleIds": newPuzzleIds,
            "practiceQueue.completedPuzzleIds": [],
            "practiceQueue.assignedAt": assignedAt,
            "practiceQueue.generationToken": null,
            "practiceQueue.generationLockUntil": null,
          },
          $inc: {
            "practiceQueue.batchNumber": 1,
          },
        },
      );

    if (assignmentResult.matchedCount !== 1) {
      throw new Error(
        "Practice batch assignment failed: generation lock is no longer owned by this request.",
      );
    }

    // Assignment released the lock.
    generationToken = null;

    const updatedProgress = await UserPuzzleProgressModel.findOne({
      userId: user.userId,
    })
      .select("practiceQueue.batchNumber")
      .lean();

    if (!updatedProgress) {
      throw new Error(
        "Practice progress could not be retrieved after batch assignment.",
      );
    }

    const puzzles = await getSavedPracticeBatch(
      newPuzzleIds,
      [],
    );

    console.info("Practice batch assigned successfully:", {
      userId: user.userId,
      batchNumber: updatedProgress.practiceQueue.batchNumber,
      puzzleCount: puzzles.length,
    });

    return NextResponse.json({
      success: true,
      batchNumber: updatedProgress.practiceQueue.batchNumber,
      assignedAt,
      puzzles,
      completedCount: 0,
      totalCount: puzzles.length,
    });
  } catch (error) {
    if (generationToken) {
      await UserPuzzleProgressModel.collection
        .updateOne(
          {
            userId: user.userId,
            "practiceQueue.generationToken": generationToken,
          },
          {
            $set: {
              "practiceQueue.generationToken": null,
              "practiceQueue.generationLockUntil": null,
            },
          },
        )
        .catch((releaseError: unknown) => {
          console.error(
            "Unable to release Practice generation lock:",
            releaseError,
          );
        });
    }

    console.error("Practice batch API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load your Practice village.",
      },
      { status: 500 },
    );
  }
});
