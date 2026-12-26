
import { NextResponse } from "next/server";
import type { Types } from "mongoose";
import type { PracticeQueueProgress } from "@/types/puzzle";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";

import { Chess } from "chess.js";
import catalog from "@/backend/lib/puzzles/village.json";

import { getPuzzleSideToMove } from "@/backend/lib/puzzles/puzzleApi";

import Puzzle from "@/backend/models/Puzzle";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

const PRACTICE_BATCH_SIZE = 10;
const levelCount = catalog.length / PRACTICE_BATCH_SIZE;
// CC0 snapshot from https://database.lichess.org/#puzzles.
// One puzzle per ten-point interval. Village 300 corresponds to Lichess 400.
const byId = new Map(catalog.map((entry) => [entry.id, entry]));

interface PracticePuzzleResponse {
  id: string;
  databaseId: string;
  initialFen: string;
  fen: string;
  rating: number;
  lichessRating: number;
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

async function createOrReusePuzzle(parsed: (typeof catalog)[number]) {
  const game = new Chess(parsed.initialFen);
  const [setup, ...solution] = parsed.moves.split(" ");
  const { from, to } = game.move(setup);
  const fen = game.fen();
  const savedPuzzle = await Puzzle.findOneAndUpdate(
    {
      externalId: parsed.id,
    },
    {
      $max: { plays: parsed.plays },
      $setOnInsert: {
        initialFen: parsed.initialFen,
        fen,
        lastMove: { from, to },
        sideToMove: getPuzzleSideToMove(fen),
        solutionMoves: solution,
        rating: parsed.rating,
        difficulty: "medium",
        themes: parsed.themes.split(" "),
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
  replayIds?: string[],
): Promise<PracticePuzzleResponse[]> {
  const puzzles = await Puzzle.find({
    ...(replayIds ? { externalId: { $in: replayIds } } : { _id: { $in: puzzleIds } }),
    isActive: true,
    source: "library",
  }).lean();

  const puzzleMap = new Map(
    puzzles.map((puzzle) => [
      replayIds ? puzzle.externalId : puzzle._id.toString(),
      puzzle,
    ]),
  );

  const completedSet = new Set(
    completedIds.map((id) => id.toString()),
  );

  const orderedPuzzles: PracticePuzzleResponse[] = [];

  for (const key of replayIds ?? puzzleIds.map(String)) {
    const puzzle = puzzleMap.get(key);

    if (!puzzle || !puzzle.externalId) {
      throw new Error(
        `Practice queue integrity error: puzzle ${key} is missing or inactive.`,
      );
    }

    const id = puzzle._id.toString();
    const entry = byId.get(puzzle.externalId);
    if (!entry) throw new Error("Missing rated puzzle");
    orderedPuzzles.push({
      id: puzzle.externalId,
      databaseId: id,
      initialFen: puzzle.initialFen ?? puzzle.fen,
      fen: puzzle.fen,
      rating: entry.rating - 100,
      lichessRating: entry.rating,
      themes: puzzle.themes,
      plays: puzzle.plays ?? entry.plays,
      solution: puzzle.solutionMoves,
      initialPly: 0,
      lastMove: puzzle.lastMove
        ? {
            from: puzzle.lastMove.from,
            to: puzzle.lastMove.to,
          }
        : null,
      completed: !!replayIds || completedSet.has(id),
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
  queue: PracticeQueueProgress,
  requestedLevel: number,
  puzzleRating = 300,
): Promise<NextResponse> {
  const currentLevel = queue.batchNumber;
  const level = requestedLevel || currentLevel;
  const start = (level - 1) * PRACTICE_BATCH_SIZE;
  const entries = catalog.slice(start, start + PRACTICE_BATCH_SIZE);
  // Browsing never replaces the active queue. Future levels only expose ratings.
  const locked = level > currentLevel;
  const puzzles = locked ? [] : await getSavedPracticeBatch(
    queue.puzzleIds,
    queue.completedPuzzleIds,
    level < currentLevel ? entries.map((entry) => entry.id) : undefined,
  );

  return NextResponse.json({
    success: true,
    batchNumber: level,
    currentLevel,
    levelCount,
    puzzleRating,
    lockedRatings: locked ? entries.map((entry) => entry.rating - 100) : [],
    assignedAt: level === currentLevel ? queue.assignedAt : null,
    puzzles,
    completedCount: puzzles.filter((puzzle) => puzzle.completed).length,
    totalCount: PRACTICE_BATCH_SIZE,
  });
}

export const GET = withAuth(async (request, user) => {
  try {
    const requestedLevel = Number(request.nextUrl.searchParams.get("level"));
    if (!Number.isInteger(requestedLevel) || requestedLevel < 0 || requestedLevel > levelCount) {
      return NextResponse.json({ success: false, message: "Invalid level" }, { status: 400 });
    }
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
    if (queue.rated && (hasUnfinishedPuzzles(puzzleIds, completedIds) ||
        queue.batchNumber * PRACTICE_BATCH_SIZE >= catalog.length)) {
      return await createBatchResponse(queue, requestedLevel, progress.puzzleRating);
    }

    // Legacy random batches have no earned milestone.
    const offset = queue.rated ? queue.batchNumber * PRACTICE_BATCH_SIZE : 0;
    const rawPuzzles = catalog.slice(offset, offset + PRACTICE_BATCH_SIZE);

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
            "practiceQueue.rated": true,
            "practiceQueue.batchNumber": queue.rated ? queue.batchNumber + 1 : 1,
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
          .select("practiceQueue puzzleRating")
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

        return await createBatchResponse(latestQueue, requestedLevel, latestProgress.puzzleRating);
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

    return await createBatchResponse(
      assignedProgress.practiceQueue, requestedLevel, assignedProgress.puzzleRating,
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
