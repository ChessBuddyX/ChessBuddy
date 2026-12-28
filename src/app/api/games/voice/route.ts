import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { botSpeech } from "@/backend/lib/games/botSpeech";
import { allowedLine } from "@/lib/reef/dialogue";
import { bots } from "@/lib/bots";

const selection = z.object({
  bot: z.number().int().min(0).max(bots.length - 1),
  text: z.string().max(160),
});

export const POST = withAuth(async request => {
  const input = selection.safeParse(await request.json().catch(() => null));
  if (!input.success || !allowedLine(input.data.bot, input.data.text)) {
    return NextResponse.json({ error: "Unknown voice line" }, { status: 400 });
  }
  try {
    const audio = await botSpeech(input.data.bot, input.data.text);
    return new NextResponse(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Bot voice temporarily unavailable" }, { status: 503 });
  }
});
