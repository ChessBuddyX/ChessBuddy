import { LimitError, recordActivity, withQuota } from "@/backend/lib/access";
import { isAchievement, levelUnlocks } from "@/lib/rewards";
import { completePreview } from "@/backend/lib/developer/practice";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";

import Puzzle from "@/backend/models/Puzzle";
import { LEVEL_SIZE } from "@/backend/lib/training/personal";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

interface CompletePuzzleBody {
  moves: string[];
  attempts?: number;
  hints?: number;
  journeyId?: string;
}

interface RouteContext {
  params: Promise<{
    puzzleId: string;
  }>;
}

function isCompletePuzzleBody(
  value: unknown,
): value is CompletePuzzleBody {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("moves" in value)) {
    return false;
  }

  if (
    !Array.isArray(value.moves) ||
    value.moves.length === 0 ||
    !value.moves.every(
      (move: unknown) =>
        typeof move === "string" && move.length > 0,
    )
  ) {
    return false;
  }

  if (
    "journeyId" in value &&
    value.journeyId !== undefined &&
    typeof value.journeyId !== "string"
  ) {
    return false;
  }

  for (const key of ["attempts", "hints"] as const) {
    const count = (value as Record<string, unknown>)[key];
    if (count !== undefined && (typeof count !== "number" || !Number.isSafeInteger(count)
      || count < (key === "attempts" ? 1 : 0))) return false;
  }
  return true;
}

export const POST = withAuth<[RouteContext]>(
  async (request: NextRequest, user, context) => {
    try {
      await connectDB();

      const { puzzleId } = await context.params;

      if (/^preview-\d+$/.test(puzzleId)) {
        const preview = await request.json().catch(() => null);
        if (!isCompletePuzzleBody(preview)) return NextResponse.json({ success: false }, { status: 400 });
        return await completePreview(user, puzzleId, preview.moves);
      }
      if (!mongoose.isValidObjectId(puzzleId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid puzzle ID",
          },
          { status: 400 },
        );
      }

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

      if (!isCompletePuzzleBody(body)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid completion data",
          },
          { status: 400 },
        );
      }

      const { moves, journeyId } = body;

      const puzzle = await Puzzle.findOne({
        _id: puzzleId,
        isActive: true,
        $or: [
          { source: "library" },
          {
            source: "mistake",
            verified: true,
            userId: user.userId,
          },
        ],
      });

      if (!puzzle) {
        return NextResponse.json(
          {
            success: false,
            message: "Puzzle not found",
          },
          { status: 404 },
        );
      }

      await UserPuzzleProgressModel.updateOne(
        { userId: user.userId },
        {
          $setOnInsert: {
            userId: user.userId,
            dailyCompletions: [],
            journey: [],
            practiceQueue: {
              batchNumber: 0,
              puzzleIds: [],
              completedPuzzleIds: [],
              assignedAt: null,
              generationToken: null,
              generationLockUntil: null,
            },
            totalSolved: 0,
            totalAttempted: 0,
          },
        },
        { upsert: true },
      );

      const userProgress = await UserPuzzleProgressModel.findOne({
        userId: user.userId,
      });

      if (!userProgress) {
        throw new Error("Unable to retrieve user puzzle progress");
      }

      const puzzleObjectId = puzzle._id;

      const isPracticeQueuePuzzle =
        userProgress.practiceQueue.puzzleIds.some(
          (id) => id.toString() === puzzleObjectId.toString(),
        );

      // Both library and personal houses must be assigned to this player.
      // Daily puzzles must use their dedicated completion endpoint.
      if ((puzzle.externalId || puzzle.source === "mistake") && !isPracticeQueuePuzzle) {
        return NextResponse.json(
          {
            success: false,
            message: "This puzzle is not assigned to your Practice queue",
          },
          { status: 400 },
        );
      }

      const solved =
        moves.length === puzzle.solutionMoves.length &&
        moves.every(
          (move, index) => move === puzzle.solutionMoves[index],
        );

      // Practice queue completion is handled atomically.
      if (isPracticeQueuePuzzle) {
        const alreadyCompleted =
          userProgress.practiceQueue.completedPuzzleIds.some(
            (id) => id.toString() === puzzleObjectId.toString(),
          );

        if (alreadyCompleted) {
          return NextResponse.json({
            success: true,
            solved: true,
            alreadyCompleted: true,
            message: "Puzzle already completed",
            progress: {
              totalSolved: userProgress.totalSolved,
              totalAttempted: userProgress.totalAttempted,
              completedPuzzleIds:
                userProgress.practiceQueue.completedPuzzleIds.map(
                  (id) => id.toString(),
                ),
            },
          });
        }

        const queue = userProgress.practiceQueue;
        const position = queue.completedPuzzleIds.length;
        if (queue.rated && queue.puzzleIds[position]?.toString() !== puzzleId) {
          return NextResponse.json(
            { success: false, message: "Complete the previous house first." },
            { status: 409 },
          );
        }
        const milestone = solved && queue.rated && position === LEVEL_SIZE - 1
          ? 300 + queue.batchNumber * 100
          : undefined;

        if (solved) {
          const solvedAt = new Date();
          const day = solvedAt.toISOString().slice(0, 10);
          const updateResult = await withQuota(user, "practice", 1, async () =>
            UserPuzzleProgressModel.updateOne(
              {
                userId: user.userId,
                "practiceQueue.puzzleIds": puzzleObjectId,
                "practiceQueue.completedPuzzleIds": {
                  $ne: puzzleObjectId,
                },
              },
              {
                ...(milestone && { $set: { puzzleRating: milestone, ["levelDates." + queue.batchNumber]: new Date() } }),
                ...(puzzle.source === "mistake" && {
                  $push: { personalSolves: {
                    puzzleId: puzzleObjectId,
                    house: (queue.batchNumber - 1) * LEVEL_SIZE + position + 1,
                    solvedAt,
                    attempts: body.attempts ?? 1,
                    hints: body.hints ?? 0,
                  } },
                }),
                $addToSet: {
                  "practiceQueue.completedPuzzleIds": puzzleObjectId,
                  ...(milestone && {
                    unreadLevels: queue.batchNumber,
                    unreadRewards: { $each: levelUnlocks(queue.batchNumber).filter(id => !isAchievement(id)) },
                  }),
                },
                $inc: {
                  ...(puzzle.source !== "mistake" && { ["practiceDays." + day]: 1 }),
                  totalSolved: 1,
                  totalAttempted: 1,
                },
              },
            ), result => result.modifiedCount);
          if (updateResult.modifiedCount) await recordActivity(user.userId, day);

          if (updateResult.modifiedCount === 0) {
            const latestProgress =
              await UserPuzzleProgressModel.findOne({
                userId: user.userId,
              });

            const wasCompleted =
              latestProgress?.practiceQueue.completedPuzzleIds.some(
                (id) => id.toString() === puzzleObjectId.toString(),
              ) ?? false;

            if (!wasCompleted) {
              return NextResponse.json(
                {
                  success: false,
                  message: "Unable to update Practice progress",
                },
                { status: 409 },
              );
            }

            return NextResponse.json({
              success: true,
              solved: true,
              alreadyCompleted: true,
              message: "Puzzle already completed",
              progress: {
                totalSolved: latestProgress?.totalSolved ?? 0,
                totalAttempted: latestProgress?.totalAttempted ?? 0,
                completedPuzzleIds:
                  latestProgress?.practiceQueue.completedPuzzleIds.map(
                    (id) => id.toString(),
                  ) ?? [],
              },
            });
          }
        } else {
          await UserPuzzleProgressModel.updateOne(
            {
              userId: user.userId,
              "practiceQueue.puzzleIds": puzzleObjectId,
              "practiceQueue.completedPuzzleIds": {
                $ne: puzzleObjectId,
              },
            },
            {
              $inc: {
                totalAttempted: 1,
                ...(puzzle.source === "mistake" && { ["personalActivity." + puzzleObjectId + ".failed"]: 1 }),
              },
            },
          );
        }

        const latestProgress =
          await UserPuzzleProgressModel.findOne({
            userId: user.userId,
          });

        if (!latestProgress) {
          throw new Error("Unable to retrieve updated progress");
        }

        return NextResponse.json({
          success: true,
          solved,
          alreadyCompleted: false,
          milestone,
          message: solved
            ? "Puzzle solved successfully"
            : "Incorrect solution. Try again.",
          progress: {
            totalSolved: latestProgress.totalSolved,
            totalAttempted: latestProgress.totalAttempted,
            completedPuzzleIds:
              latestProgress.practiceQueue.completedPuzzleIds.map(
                (id) => id.toString(),
              ),
          },
        });
      }

      // Existing regular-puzzle and Journey completion behaviour.
      let journeyProgress = null;

      if (journeyId) {
        journeyProgress = userProgress.journey.find(
          (journey) => journey.journeyId === journeyId,
        );

        if (!journeyProgress) {
          return NextResponse.json(
            {
              success: false,
              message: "Journey progress not found",
            },
            { status: 404 },
          );
        }

        if (journeyProgress.status === "locked") {
          return NextResponse.json(
            {
              success: false,
              message: "This journey is locked",
            },
            { status: 403 },
          );
        }
      }

      userProgress.totalAttempted += 1;

      if (solved) {
        userProgress.totalSolved += 1;

        if (journeyProgress) {
          const alreadyInJourney =
            journeyProgress.completedPuzzleIds.some(
              (completedId) =>
                completedId.toString() === puzzleObjectId.toString(),
            );

          if (!alreadyInJourney) {
            journeyProgress.completedPuzzleIds.push(puzzleObjectId);
          }
        }
      }

      await userProgress.save();

      return NextResponse.json({
        success: true,
        solved,
        message: solved
          ? "Puzzle solved successfully"
          : "Incorrect solution. Try again.",
        progress: {
          totalSolved: userProgress.totalSolved,
          totalAttempted: userProgress.totalAttempted,
          journey: journeyProgress
            ? {
                journeyId: journeyProgress.journeyId,
                status: journeyProgress.status,
                completedPuzzleIds:
                  journeyProgress.completedPuzzleIds.map(
                    (id) => id.toString(),
                  ),
              }
            : null,
        },
      });
    } catch (error) {
      if (error instanceof LimitError) {
        return NextResponse.json({ success: false, message: error.message }, { status: error.statusCode });
      }
      console.error("Puzzle completion error:", error);

      return NextResponse.json(
        {
          success: false,
          message: "Unable to update puzzle progress",
        },
        { status: 500 },
      );
    }
  },
);
