import { model, models, Schema, type Model, type Types } from "mongoose";
import { botId, type BotSettings, type CustomBot } from "@/lib/customBots";
import { forest } from "@/lib/forest/cast";
import type { Player } from "../developer/scope";
import { createAppError } from "../errors/createAppError";
import { connectDB } from "../mongodb";

type SavedBot = { userId: Types.ObjectId; settings: BotSettings };
const schema = new Schema<SavedBot>({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  // All writes replace the entire Zod-validated settings object.
  settings: { type: Schema.Types.Mixed, required: true },
});
export const CustomOpponent = (models.CustomOpponent as Model<SavedBot> | undefined)
  ?? model<SavedBot>("CustomOpponent", schema);

export function profile(row: SavedBot & { _id: Types.ObjectId }): CustomBot {
  // The former Buddy picker had seven slots. Keep old records playable
  // without writing to the collection just to display a profile.
  const avatar = row.settings.avatar % forest.length;
  return { ...row.settings, avatar, id: row._id.toString() };
}

export async function ownedBot(player: Player, id: unknown) {
  const parsed = botId.safeParse(id);
  if (!parsed.success) throw createAppError("Invalid bot ID.", 400);
  await connectDB();
  const bot = await CustomOpponent.findOne({ _id: parsed.data, userId: player.userId }).lean();
  if (!bot) throw createAppError("Bot not found. Refresh your collection.", 404);
  return profile(bot);
}
