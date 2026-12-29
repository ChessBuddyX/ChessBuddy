import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { playerStats, usernameSchema } from "@/backend/lib/games/chesscom/api";

const input = z.object({ site: z.enum(["Chess.com", "Lichess"]), username: usernameSchema });
const rating = z.number().int().positive();
const chessStats = z.record(z.string(), z.unknown());
const chessMode = z.object({ last: z.object({ rating }) });
const lichessStats = z.object({ perfs: z.record(z.string(), z.unknown()) });
const lichessMode = z.object({ games: z.number().positive(), rating });
const modes = ["Bullet", "Blitz", "Rapid"];
let lichessRetryAt = 0;

function failure(status: number) {
  const error = status === 404 ? "Player not found. Check the username."
    : status === 429 ? "Too many requests. Try again in a minute."
    : "Couldn’t load public ratings. Try again later.";
  return NextResponse.json({ error }, { status });
}

export const POST = withAuth(async request => {
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the site and username." }, { status: 400 });
  const { site, username } = parsed.data;
  const ratings: Record<string, number> = {};
  try {
    if (site === "Chess.com") {
      const stats = chessStats.parse(await playerStats(username));
      for (const name of [...modes, "Daily"]) {
        const mode = chessMode.safeParse(stats["chess_" + name.toLowerCase()]);
        if (mode.success) ratings[name] = mode.data.last.rating;
      }
    } else {
      if (Date.now() < lichessRetryAt) return failure(429);
      const response = await fetch("https://lichess.org/api/user/" + encodeURIComponent(username), {
        headers: { Accept: "application/json", "User-Agent": "ChessBuddy/1.0 (profile ratings)" },
        signal: AbortSignal.timeout(10000), cache: "no-store", redirect: "error",
      });
      if (response.status === 429) lichessRetryAt = Date.now() + 60_000;
      if (!response.ok) return failure([404, 429].includes(response.status) ? response.status : 502);
      const { perfs } = lichessStats.parse(await response.json());
      for (const name of [...modes, "Classical", "Correspondence"]) {
        const mode = lichessMode.safeParse(perfs[name.toLowerCase()]);
        if (mode.success) ratings[name] = mode.data.rating;
      }
    }
    return NextResponse.json({ ratings }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const status = error instanceof Error && "statusCode" in error ? error.statusCode : undefined;
    return failure(status === 404 || status === 429 ? status : 502);
  }
});
