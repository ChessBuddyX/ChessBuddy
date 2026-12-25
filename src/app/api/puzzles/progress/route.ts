import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

export const GET = withAuth(
  async (_request, user) => {
    await connectDB();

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
        puzzleRating: progress.puzzleRating ?? 300,
        totalSolved: progress.totalSolved,
        totalAttempted: progress.totalAttempted,
        dailyCompletions: progress.dailyCompletions,
        journey: progress.journey,
        createdAt: progress.createdAt,
        updatedAt: progress.updatedAt,
      },
    });
  },
);