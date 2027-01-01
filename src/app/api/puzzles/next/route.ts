
import { practiceAllowed } from "@/types/access";
import { getAccess } from "@/backend/lib/access";
import type { Player } from "@/backend/lib/developer/scope";
import { practiceBatch } from "@/backend/lib/developer/practice";
import { NextResponse } from "next/server";
import type { UserPuzzleProgress, PracticeBatchPuzzle } from "@/types/puzzle";
import { housesSolved, LEVEL_SIZE as PRACTICE_BATCH_SIZE, levelFloor, planHouses } from "@/backend/lib/training/personal";
import { DAYS, repetitionsOf } from "@/backend/lib/training/repetition";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { ANALYSIS_VERSION } from "@/backend/lib/game-review/config";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

import { Chess } from "chess.js";
import { practiceCatalog as catalog } from "@/backend/lib/puzzles/practiceCatalog";

import { getPuzzleSideToMove } from "@/backend/lib/puzzles/puzzleApi";

import Puzzle from "@/backend/models/Puzzle";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

const levelCount = catalog.length / PRACTICE_BATCH_SIZE;
type Progress = Pick<UserPuzzleProgress, "practiceQueue" | "personalSolves" | "userId" | "puzzleRating" | "repetitions">;

// CC0 snapshot from https://database.lichess.org/#puzzles.
// Each ten-point interval has one library puzzle. Personal positions take the
// place of a library house without changing the level or its milestone.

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
  progress: Progress, level: number, retry = true,
): Promise<PracticeBatchPuzzle[]> {
  const { practiceQueue: queue, userId, personalSolves = [] } = progress;
  const offset = (level - 1) * PRACTICE_BATCH_SIZE;
  const entries = catalog.slice(offset, offset + PRACTICE_BATCH_SIZE);
  const replay = level < queue.batchNumber;
  const completed = replay ? entries.length : queue.completedPuzzleIds.length;
  const previous = personalSolves.filter((solve) =>
    solve.house > offset && solve.house <= offset + entries.length,
  );
  const filter = { userId, source: "mistake", isActive: true } as const;
  const [library, solved, pending] = await Promise.all([
    Puzzle.find({
      externalId: { $in: entries.map((entry) => entry.id) },
      source: "library", isActive: true,
    }).lean(),
    Puzzle.find({ ...filter, _id: { $in: previous.map((solve) => solve.puzzleId) } }).lean(),
    replay ? [] : Puzzle.find({
      ...filter, verified: true, availableHouse: { $lte: offset + entries.length },
      rating: { $gte: levelFloor(offset + 1), $lt: levelFloor(offset + 1) + 100 },
      _id: { $nin: personalSolves.map((solve) => solve.puzzleId) },
    }).sort({ availableHouse: 1, rating: 1, createdAt: 1, _id: 1 }).lean(),
  ]);
  const byId = new Map([...library, ...solved, ...pending].map((puzzle) => [String(puzzle._id), puzzle]));
  const base = entries.map((entry, i) => {
    const past = previous.find((solve) => solve.house === offset + i + 1);
    if (past && byId.has(String(past.puzzleId))) return String(past.puzzleId);
    const regular = library.find((puzzle) => puzzle.externalId === entry.id);
    if (!regular) throw new Error("Missing practice house");
    return String(regular._id);
  });
  const ids = planHouses(
    base, offset, completed, Math.max(0, ...personalSolves.map((solve) => solve.house)),
    pending.map((puzzle) => ({ id: String(puzzle._id), availableHouse: puzzle.availableHouse!, rating: puzzle.rating })),
  );

  if (!replay && ids.some((id, i) => i >= completed && id !== String(queue.puzzleIds[i]))) {
    // Keep already solved IDs even if a later review retired their positions.
    const result = await UserPuzzleProgressModel.updateOne({
      userId, "practiceQueue.batchNumber": level,
      "practiceQueue.puzzleIds": queue.puzzleIds,
      "practiceQueue.completedPuzzleIds": queue.completedPuzzleIds,
    }, { $set: {
      "practiceQueue.puzzleIds": ids.map((id, i) => i < completed ? queue.puzzleIds[i] : id),
    } });
    if (!result.matchedCount) {
      if (!retry) throw new Error("Practice queue changed during assignment");
      const latest = await UserPuzzleProgressModel.findOne({ userId }).lean();
      if (!latest) throw new Error("Practice progress missing");
      return getSavedPracticeBatch(latest, level, false);
    }
  }

  return ids.map((id, index) => {
    const puzzle = byId.get(id)!;
    const personal = puzzle.source === "mistake" ? puzzle.personal : undefined;
    const entry = entries[index];
    return {
      id: puzzle.externalId ?? id, databaseId: id, personal,
      initialFen: puzzle.initialFen ?? puzzle.fen, fen: puzzle.fen,
      rating: personal ? puzzle.rating : entry.rating - 100,
      lichessRating: personal ? undefined : entry.rating,
      themes: puzzle.themes, plays: puzzle.plays ?? (personal ? 0 : entry.plays),
      solution: puzzle.solutionMoves, initialPly: 0, lastMove: puzzle.lastMove,
      completed: index < completed, completedAt: null,
    };
  });
}

function hasUnfinishedPuzzles(
  puzzleIds: Progress["practiceQueue"]["puzzleIds"],
  completedIds: Progress["practiceQueue"]["completedPuzzleIds"],
): boolean {
  const completedSet = new Set(
    completedIds.map((id) => id.toString()),
  );

  return puzzleIds.some(
    (id) => !completedSet.has(id.toString()),
  );
}

async function findUnassignedReview(userId: Progress["userId"]) {
  const review = await GameReview.findOne({
    userId, playerColor: null, status: "completed", analysisVersion: ANALYSIS_VERSION,
  }).select("gameId").sort({ updatedAt: -1 }).lean();
  if (!review) return;
  const game = await Game.findOne({ _id: String(review.gameId), userId: String(userId) })
    .select("title metadata.white metadata.black").lean();
  if (!game) return;
  const { white, black } = game.metadata ?? {};
  return { gameId: String(game._id), title: white && black ? white + " vs " + black : game.title };
}

async function dueReviews(progress: Progress): Promise<PracticeBatchPuzzle[]> {
  const now = new Date();
  const due = [...repetitionsOf(progress)].filter(([, item]) => item.dueAt <= now)
    .sort((a, b) => a[1].dueAt.getTime() - b[1].dueAt.getTime());
  if (!due.length) return [];
  const puzzles = await Puzzle.find({
    _id: { $in: due.map(([id]) => id) }, isActive: true,
    $or: [{ source: "library" }, { source: "mistake", userId: progress.userId, verified: true }],
  }).lean();
  const byId = new Map(puzzles.map((p) => [String(p._id), p]));
  return due.flatMap(([id, item]) => {
    const p = byId.get(id);
    if (!p) return [];
    return [{
      id: p.externalId ?? id, databaseId: id, personal: p.personal, reviewDay: DAYS[item.step],
      initialFen: p.initialFen ?? p.fen, fen: p.fen, lastMove: p.lastMove,
      rating: p.rating, themes: p.themes, plays: p.plays ?? 0, solution: p.solutionMoves,
      initialPly: 0, completed: false, completedAt: null,
    }];
  });
}

async function createBatchResponse(
  user: Player,
  progress: Progress,
  requestedLevel: number,
  newlyAssigned = false,
): Promise<NextResponse> {
  const { practiceQueue: queue, puzzleRating = 300 } = progress;
  const currentLevel = queue.batchNumber;
  const level = requestedLevel || currentLevel;
  const start = (level - 1) * PRACTICE_BATCH_SIZE;
  const entries = catalog.slice(start, start + PRACTICE_BATCH_SIZE);
  // Browsing never replaces the active queue. Future levels only expose ratings.
  const locked = level > currentLevel;
  const [puzzles, unassigned, due, access] = await Promise.all([
    locked ? [] : getSavedPracticeBatch(progress, level),
    level === currentLevel ? findUnassignedReview(progress.userId) : undefined,
    level === currentLevel ? dueReviews(progress) : [],
    getAccess(user),
  ]);
  const remaining = access.remaining?.practice;
  const solved = housesSolved(queue);
  const completed = puzzles.filter(puzzle => puzzle.completed).length;

  return NextResponse.json({
    success: true,
    unassigned,
    due,
    batchNumber: level,
    currentLevel,
    newLevel: newlyAssigned && level === currentLevel,
    levelCount,
    puzzleRating,
    lockedRatings: locked ? entries.map((entry) => entry.rating - 100) : [],
    assignedAt: level === currentLevel ? queue.assignedAt : null,
    puzzles: puzzles.map((puzzle, i) => practiceAllowed(start + i, solved, remaining) ? puzzle : {
      id: puzzle.id, databaseId: puzzle.databaseId, rating: puzzle.rating, completed: puzzle.completed,
      themes: [], locked: true,
    }),
    completedCount: completed,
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

    const settings = user.settings;
    if (settings?.completed !== undefined) return NextResponse.json(practiceBatch(settings, requestedLevel));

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

    if (settings?.rating !== undefined) progress.puzzleRating = settings.rating;
    const queue = progress.practiceQueue;
    const puzzleIds = queue.puzzleIds ?? [];
    const completedIds = queue.completedPuzzleIds ?? [];

    // If the current batch is unfinished, return it.
    if (queue.rated && (hasUnfinishedPuzzles(puzzleIds, completedIds) ||
        queue.batchNumber * PRACTICE_BATCH_SIZE >= catalog.length)) {
      return await createBatchResponse(user, progress, requestedLevel);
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
          .select("practiceQueue puzzleRating userId personalSolves repetitions")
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

        return await createBatchResponse(user, latestProgress, requestedLevel);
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

    return await createBatchResponse(user, { ...assignedProgress, puzzleRating: settings?.rating ?? assignedProgress.puzzleRating }, requestedLevel, true);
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
}, "preferences");
