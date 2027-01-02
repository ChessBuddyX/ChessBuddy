import { NextResponse } from "next/server";
import mongoose, { type ClientSession } from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import { removeGameTraining } from "@/backend/lib/training/assignedTraining";
import { removePuzzleProgress } from "@/backend/lib/training/removePuzzleProgress";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import Puzzle from "@/backend/models/Puzzle";
import { changeReview } from "../training/skillProfile";
import User from "@/backend/models/User";

async function removeOwnedGame(userId: string, gameId: string, session: ClientSession | null) {
  const owner = { _id: gameId, userId };
  const game = await Game.findOne(owner).select("source externalGameId").session(session).lean();
  if (!game) return false;

  const reviews = { userId, gameId: game._id };
  const reviewIds = await GameReview.distinct("_id", reviews).session(session);
  const puzzles = {
    userId, source: "mistake" as const,
    $or: [
      { sourceGameId: game._id },
      { "personal.gameId": gameId },
      { sourceReviewId: { $in: reviewIds.map(String) } },
    ],
  };
  const puzzleIds = await Puzzle.distinct("_id", puzzles).session(session);
  await removePuzzleProgress(userId, puzzleIds, session);
  await removeGameTraining(userId, gameId, session);

  if (game.source === "bot" && game.externalGameId) {
    // Keep permanent crowns, without retaining the deleted match's identifier.
    const account = await User.findById(userId).select("legendaryBots").session(session).lean();
    for (const [bot, match] of Object.entries(account?.legendaryBots ?? {})) {
      if (match !== game.externalGameId) continue;
      const key = "legendaryBots." + bot;
      await User.updateOne({ _id: userId, [key]: match }, { $set: { [key]: "earned" } }, { session: session ?? undefined });
    }
  }

  // Keep the game until cleanup succeeds so standalone MongoDB can retry a failure.
  await Puzzle.deleteMany(puzzles, { session: session ?? undefined });
  await GameReview.deleteMany(reviews, { session: session ?? undefined });
  const result = await Game.deleteOne(owner, { session: session ?? undefined });
  return result.deletedCount === 1;
}

export async function deleteGame(
  user: { userId: string },
  context: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await context.params;
  if (!mongoose.isObjectIdOrHexString(gameId)) {
    return NextResponse.json({ success: false, message: "Invalid game ID" }, { status: 400 });
  }

  const { connection } = await connectDB();
  const remove = (session: ClientSession | null) => removeOwnedGame(user.userId, gameId.toLowerCase(), session);
  const deleted = await changeReview(user.userId, gameId.toLowerCase(), async () => {
    try {
      return await connection.transaction(remove);
    } catch (error) {
      // Local standalone mongod rejects the first operation in a transaction.
      if (!(error instanceof mongoose.mongo.MongoServerError && error.code === 20 &&
        error.message.includes("Transaction numbers"))) throw error;
      return await remove(null);
    }
  });
  if (!deleted) {
    return NextResponse.json({ success: false, message: "Game not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true, message: "Game and related data deleted." });
}
