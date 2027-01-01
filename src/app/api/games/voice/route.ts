import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { botSpeech, customBotSpeech } from "@/backend/lib/games/botSpeech";
import { ownedBot } from "@/backend/lib/games/customBots";
import { botId } from "@/lib/customBots";
import { forest } from "@/lib/forest/cast";
import { allowedForestLine } from "@/lib/forest/dialogue";
import { allowedLine } from "@/lib/reef/dialogue";
import { bots } from "@/lib/bots";

const text = z.string().max(160);
const position = z.strictObject({
  before: z.string().max(128),
  lan: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
}).optional();
const selection = z.union([
  z.strictObject({ bot: z.number().int().min(0).max(bots.length - 1), text, position }),
  z.strictObject({ customId: botId, text, position }),
]);
const unknownLine = () => NextResponse.json({ error: "Unknown voice line" }, { status: 400 });

export const POST = withAuth(async (request, player) => {
  const input = selection.safeParse(await request.json().catch(() => null));
  if (!input.success) return unknownLine();
  const data = input.data;
  let synthesize: () => Promise<Buffer>;
  if ("customId" in data) {
    const custom = await ownedBot(player, data.customId);
    if (custom.voice < 0 || !allowedForestLine(forest[custom.avatar].id, data.text, data.position)) return unknownLine();
    synthesize = () => customBotSpeech(custom.voice, data.text);
  } else {
    if (!allowedLine(data.bot, data.text, data.position)) return unknownLine();
    synthesize = () => botSpeech(data.bot, data.text);
  }
  try {
    const audio = await synthesize();
    return new NextResponse(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Bot voice temporarily unavailable" }, { status: 503 });
  }
});
