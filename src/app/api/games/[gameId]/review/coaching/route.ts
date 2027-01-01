import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { generateGameReports } from "@/backend/ai/gameReport";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { ANALYSIS_VERSION, REVIEW_DEPTHS } from "@/backend/lib/game-review/config";
import { getMainline } from "@/backend/lib/games/getMainline";
import { connectDB } from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

type Context = { params: Promise<{ gameId: string }> };
const pending = new Map<string, ReturnType<typeof generateGameReports>>();

function stale() {
  return NextResponse.json({ message: "The review changed. Reload the report to see the latest analysis." }, { status: 409 });
}

export const POST = withAuth<[Context]>(async (request, user, context) => {
  const { gameId } = await context.params;
  const body = await request.json().catch(() => null);
  if (!mongoose.isValidObjectId(gameId) ||
      typeof body?.mainlineSignature !== "string" ||
      !REVIEW_DEPTHS.includes(body.depth)) {
    return NextResponse.json({ message: "Invalid review request." }, { status: 400 });
  }
  await connectDB();
  const game = await Game.findOne({ _id: gameId, userId: user.userId }).select("nodes");
  if (!game) return NextResponse.json({ message: "Game not found." }, { status: 404 });

  const mainline = getMainline(game.toObject({ flattenMaps: true }).nodes);
  const signature = createHash("sha256").update(mainline.signaturePayload).digest("hex");
  if (signature !== body.mainlineSignature) return stale();
  const filter = {
    gameId: game._id,
    userId: user.userId,
    status: "completed" as const,
    mainlineSignature: signature,
    analysisVersion: ANALYSIS_VERSION,
    depth: body.depth,
  };
  const review = await GameReview.findOne(filter)
    .select("updatedAt moves white.aiReport black.aiReport white.accuracy black.accuracy white.counts black.counts white.phases black.phases white.analysis.tacticalPlay black.analysis.tacticalPlay")
    .lean();
  if (!review) return stale();
  if (review.white.aiReport && review.black.aiReport) {
    return NextResponse.json({ white: review.white.aiReport, black: review.black.aiReport });
  }
  if (!process.env.GROQ_API_KEY || !process.env.GROQ_MODEL) {
    return NextResponse.json({ message: "AI coaching is not configured on this server." }, { status: 503 });
  }

  // Share a single model request between tabs viewing the same review revision.
  const key = [review._id, body.depth, review.updatedAt?.getTime()].join("/");
  let job = pending.get(key);
  if (!job) {
    job = generateGameReports(review, mainline).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  const reports = await job.catch(() => null);
  if (!reports) {
    return NextResponse.json({ message: "The AI coach couldn't prepare the report. Please try again." }, { status: 502 });
  }

  // Re-analysis replaces both player records. Never attach an older response to a new review.
  const saved = await GameReview.updateOne(
    { ...filter, _id: review._id, updatedAt: review.updatedAt },
    { $set: { "white.aiReport": reports.white, "black.aiReport": reports.black } },
    { runValidators: true },
  );
  if (!saved.matchedCount) {
    const current = await GameReview.findOne(filter).select("white.aiReport black.aiReport").lean();
    if (!current?.white.aiReport || !current.black.aiReport) return stale();
    return NextResponse.json({ white: current.white.aiReport, black: current.black.aiReport });
  }
  return NextResponse.json(reports);
});
