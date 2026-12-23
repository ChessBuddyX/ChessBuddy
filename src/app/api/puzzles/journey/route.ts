
import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import UserPuzzleProgressModel from "@/backend/models/UserPuzzleProgress";

export const GET = withAuth(
  async (_request, user) => {
    await connectDB();

    const progress = await UserPuzzleProgressModel.findOne({
      userId: user.userId,
    })
      .select("journey")
      .lean();

    return NextResponse.json({
      success: true,
      journey: progress?.journey ?? [],
    });
  },
);
