import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { createAppError } from "@/backend/lib/errors/createAppError";
import { CustomOpponent, ownedBot, profile } from "@/backend/lib/games/customBots";
import { connectDB } from "@/backend/lib/mongodb";
import { customAction } from "@/lib/customBots";

const headers = { "Cache-Control": "private, no-store" };

export const GET = withAuth(async (_, player) => {
  await connectDB();
  const rows = await CustomOpponent.find({ userId: player.userId }).sort({ _id: -1 }).lean();
  return NextResponse.json({ bots: rows.map(profile) }, { headers });
});

export const POST = withAuth(async (request, player) => {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    throw createAppError("JSON required.", 415);
  }
  const parsed = customAction.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw createAppError("Invalid bot settings.", 400);
  const input = parsed.data;
  if (input.action === "play") {
    return NextResponse.json({ bot: await ownedBot(player, input.id) }, { headers });
  }
  await connectDB();
  const userId = player.userId;
  if (input.action === "create") {
    const bot = await CustomOpponent.create({ userId, settings: input.settings });
    return NextResponse.json({ bot: profile(bot) }, { status: 201, headers });
  }
  const filter = { userId, _id: input.id };
  const row = input.action === "delete" ? await CustomOpponent.findOneAndDelete(filter).lean()
    : await CustomOpponent.findOneAndUpdate(filter, { $set: { settings: input.settings } }, { returnDocument: "after" }).lean();
  if (!row) throw createAppError("Bot not found. Refresh your collection.", 404);
  return NextResponse.json({ bot: profile(row) }, { headers });
});
