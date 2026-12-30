import { publicSettings } from "@/lib/developer";
import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";
import { LEVEL_SIZE, housesSolved } from "@/backend/lib/training/personal";

export const GET = withAuth(
  async (request, user) => {
    await connectDB();

    const settings = user.settings;
    if (request.nextUrl.searchParams.get("view") === "themes") {
      const saved = await UserPuzzleProgressModel.findOne({ userId: user.userId }).select("practiceQueue").lean();
      return NextResponse.json(
        { simulatedRole: user.simulation?.role, preferences: settings && publicSettings(settings), completedLevels: settings?.completed ?? Math.floor(housesSolved(saved?.practiceQueue) / LEVEL_SIZE) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const progress = await UserPuzzleProgressModel.findOneAndUpdate(
      { userId: user.userId },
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
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    ).lean();

    if (!progress) {
      return NextResponse.json(
        { success: false, message: "Unable to load puzzle progress" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      progress: {
        puzzleRating: settings?.rating ?? progress.puzzleRating ?? 300,
        totalSolved: progress.totalSolved,
        totalAttempted: progress.totalAttempted,
        dailyCompletions: progress.dailyCompletions,
        journey: progress.journey,
        createdAt: progress.createdAt,
        updatedAt: progress.updatedAt,
      },
    });
  },
  "preferences",
);
