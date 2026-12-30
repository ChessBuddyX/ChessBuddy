import { z } from "zod";
import { FORMATS, type ChessComGame, type GameLimit } from "@/types/chess/chesscom";

export function importError(message: string, statusCode = 502) {
  return Object.assign(new Error(message), { statusCode });
}

export const usernameSchema = z.string().trim().regex(/^[a-zA-Z0-9_-]{1,50}$/);
const player = z.object({
  username: z.string(), result: z.string(),
  rating: z.number().int().positive().optional().catch(undefined),
});
const gameSchema = z.object({
  url: z.string(), pgn: z.string().min(1).max(1024 * 1024), rules: z.literal("chess"),
  white: player, black: player, time_class: z.enum(FORMATS), time_control: z.string(),
  end_time: z.number().int().positive(),
});
export type ArchivedGame = { summary: ChessComGame; pgn: string; whiteRating?: number; blackRating?: number };

function archiveRating(rating: number | undefined, pgn: string, color: "White" | "Black") {
  if (rating) return rating;
  const value = Number(pgn.match(new RegExp(`^\\[${color}Elo\\s+"(\\d{1,5})"\\]`, "m"))?.[1]);
  return value > 0 ? value : undefined;
}

// Only fixed public API paths are requested. Serialize upstream requests
// in this process and share simultaneous requests for the same resource.
let queue = Promise.resolve();
const active = new Map<string, Promise<unknown>>();
function request(username: string, tail: string) {
  const path = "https://api.chess.com/pub/player/" + encodeURIComponent(username.toLowerCase()) + tail;
  const existing = active.get(path);
  if (existing) return existing;
  const result = queue.then(async () => {
    try {
      const response = await fetch(path, {
        cache: "no-store", signal: AbortSignal.timeout(12000), redirect: "error",
        headers: { Accept: "application/json", "User-Agent": process.env.CHESSCOM_USER_AGENT || "ChessBuddy/1.0 (public game import)" },
      });
      if (response.status === 404) throw importError("No archive found. Check the Chess.com username.", 404);
      if (response.status === 429) throw importError("Chess.com is limiting requests. Please try again later.", 429);
      if (!response.ok) throw importError("Chess.com could not load the game archive. Try again.");
      return await response.json() as unknown;
    } catch (error) {
      if (error instanceof Error && "statusCode" in error) throw error;
      throw importError("Could not reach Chess.com. Please try again shortly.", 503);
    }
  }).finally(() => active.delete(path));
  active.set(path, result);
  queue = result.then(() => undefined, () => undefined);
  return result;
}

export function playerStats(username: string) {
  return request(username, "/stats");
}

export function parseGame(value: unknown, username: string): ArchivedGame | null {
  const parsed = gameSchema.safeParse(value);
  if (!parsed.success) return null;
  const { white, black, url, pgn, time_class, time_control, end_time } = parsed.data;
  const id = /^https:\/\/(?:www\.)?chess\.com\/game\/((?:live|daily)\/[a-z0-9-]+)\/?$/i.exec(url)?.[1];
  const name = username.toLowerCase();
  const side = white.username.toLowerCase() === name ? "white" : black.username.toLowerCase() === name ? "black" : null;
  if (!id || !side || !/\[Result\s+"(1-0|0-1|1\/2-1\/2)"\]/.test(pgn)) return null;
  const result = white.result === "win" ? (side === "white" ? "Win" : "Loss")
    : black.result === "win" ? (side === "black" ? "Win" : "Loss") : "Draw";
  return { pgn,
    whiteRating: archiveRating(white.rating, pgn, "White"),
    blackRating: archiveRating(black.rating, pgn, "Black"),
    summary: {
    id, side, result, white: white.username, black: black.username,
    format: time_class, timeControl: time_control,
    endedAt: end_time * 1000,
  } };
}

async function monthGames(username: string, month: string) {
  if (!/^\d{4}\/(0[1-9]|1[012])$/.test(month)) throw importError("Invalid archive month.");
  const archive = z.object({ games: z.array(z.unknown()) }).safeParse(await request(username, "/games/" + month));
  if (!archive.success) throw importError("Could not read this month's games from Chess.com.");
  return archive.data.games.flatMap((item) => {
    const game = parseGame(item, username);
    return game ? [game] : [];
  });
}

// Short-lived public archive cache for the selection step. No account
// settings or game selections are stored between visits.
const recent = new Map<string, { expires: number; games: ArchivedGame[] }>();

export async function latestGames(username: string, limit: GameLimit, reuse = false) {
  const key = username.toLowerCase() + ":" + limit;
  const cached = recent.get(key);
  if (reuse && cached && cached.expires > Date.now()) return cached.games;
  const list = z.object({ archives: z.array(z.string()) }).safeParse(await request(username, "/games/archives"));
  if (!list.success) throw importError("Could not read the Chess.com archive list.");
  const months = new Set(list.data.archives.flatMap((url) => {
    const month = /\/games\/(\d{4}\/(?:0[1-9]|1[012]))\/?$/.exec(url)?.[1];
    return month ? [month] : [];
  }));
  const found = new Map<string, ArchivedGame>();
  for (const month of [...months].sort().reverse()) {
    for (const game of await monthGames(username, month)) found.set(game.summary.id, game);
    if (found.size >= limit) break;
  }
  const games = [...found.values()].sort((a, b) => b.summary.endedAt - a.summary.endedAt).slice(0, limit);
  const now = Date.now();
  for (const [name, entry] of recent) if (entry.expires <= now) recent.delete(name);
  recent.delete(key);
  if (recent.size >= 10) recent.delete(recent.keys().next().value!);
  recent.set(key, { expires: now + 300000, games });
  return games;
}
