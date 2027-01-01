import { recordActivity, reviewDay } from "@/backend/lib/access";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { ANALYSIS_VERSION } from "@/backend/lib/game-review/config";
import { getMainline } from "@/backend/lib/games/getMainline";
import { connectDB } from "@/backend/lib/mongodb";
import { identifyOpening } from "@/backend/lib/openings/identifyOpening";
import { syncPersonalPuzzles } from "@/backend/lib/training/syncPersonalPuzzles";
import { changeReview } from "@/backend/lib/training/skillProfile";
import { puzzleChecksSchema } from "@/backend/lib/training/checkSchema";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

const input = z.object({
  gameId: z.string().regex(/^[a-f\d]{24}$/i),
  playerColor: z.enum(["white", "black", "study"]).optional(),
  verification: z.object({
    depth: z.number(), signature: z.string().length(64),
    entries: z.array(z.object({ ply: z.number().int().positive(), nodeId: z.string(), checks: puzzleChecksSchema })),
  }).optional(),
});

export const POST = withAuth(async (request, user) => {
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Invalid game or side." }, { status: 400 });
  const { gameId, playerColor, verification } = parsed.data;
  await connectDB();
  const game = await Game.findOne({ _id: gameId, userId: user.userId });
  if (!game) return NextResponse.json({ message: "Game not found." }, { status: 404 });
  const mainline = getMainline(game.toObject({ flattenMaps: true }).nodes);
  const signature = createHash("sha256").update(mainline.signaturePayload).digest("hex");
  const comparisons: Record<string, unknown> = {};
  if (verification) {
    if (verification.signature !== signature) {
      return NextResponse.json({ message: "Game changed. Please refresh." }, { status: 409 });
    }
    for (const { ply, nodeId, checks } of verification.entries) {
      const source = mainline.moves[ply - 1];
      if (!source || source.nodeId !== nodeId || source.move.color !== playerColor?.[0]) {
        return NextResponse.json({ message: "Invalid position." }, { status: 400 });
      }
      comparisons["moves." + (ply - 1) + ".puzzleChecks"] = checks;
    }
  }
  const save = () => GameReview.findOneAndUpdate({
    gameId, userId: user.userId, mainlineSignature: signature,
    ...(verification && { depth: verification.depth }),
    status: "completed", analysisVersion: ANALYSIS_VERSION,
  }, { $set: {
    ...comparisons,
    ...(playerColor && { playerColor }),
    openingName: identifyOpening(mainline.positions.map((fen) => ({ fen })))?.name || game.metadata?.opening || null,
  } }, { returnDocument: "after", timestamps: false }).exec();
  const review = playerColor ? await changeReview(user.userId, gameId, save) : await save();
  if (!review) return NextResponse.json({ message: "Run a new review for this game." }, { status: 409 });
  if (playerColor && playerColor !== review.playerColor) {
    throw new Error("Unable to persist the player side");
  }
  if (!review.playerColor) return NextResponse.json({ message: "Choose your side first." }, { status: 400 });
  const day = reviewDay(review);
  if (day) await recordActivity(user.userId, day);
  const summary = await syncPersonalPuzzles(review, mainline, game.metadata);
  return NextResponse.json({ success: true, summary });
});
