import { withQuota } from "@/backend/lib/access";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { latestGames, usernameSchema, importError } from "@/backend/lib/games/chesscom/api";
import { archivedBoard } from "@/backend/lib/games/chesscom/game";
import Game from "@/backend/models/Game";
import { GAME_LIMITS } from "@/types/chess/chesscom";

const search = z.object({ username: usernameSchema, limit: z.literal(GAME_LIMITS) });
const input = z.discriminatedUnion("action", [
  search.extend({ action: z.literal("search") }),
  search.extend({ action: z.literal("import"), ids: z.array(
    z.string().max(80).regex(/^(live|daily)\/[a-z0-9-]+$/i),
  ).min(1).max(100) }),
]);

export const POST = withAuth(async (request, user) => {
  const { userId } = user;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw importError("Check your Chess.com username or game selection.", 400);
  const body = parsed.data;
  const { username, limit } = body;
  const games = await latestGames(username, limit, body.action === "import");
  await connectDB();
  const rows = await Game.find({
    userId, source: "chesscom", externalGameId: { $in: games.map((g) => g.summary.id) },
  }).select("externalGameId metadata.whiteRating metadata.blackRating").lean();
  const existing = new Set(rows.map((row) => row.externalGameId));
  if (body.action === "search") {
    // Restore missing historical ratings without changing game order or move data.
    const archive = new Map(games.map(game => [game.summary.id, game]));
    const updates = rows.flatMap(row => {
      const game = row.externalGameId && archive.get(row.externalGameId);
      if (!game) return [];
      const fields: Record<string, number> = {};
      if (game.whiteRating && !row.metadata?.whiteRating) fields["metadata.whiteRating"] = game.whiteRating;
      if (game.blackRating && !row.metadata?.blackRating) fields["metadata.blackRating"] = game.blackRating;
      if (!Object.keys(fields).length) return [];
      return [{ updateOne: {
        filter: { userId, source: "chesscom" as const, externalGameId: game.summary.id },
        update: { $set: fields }, timestamps: false,
      } }];
    });
    if (updates.length) await Game.bulkWrite(updates);
    return NextResponse.json({
      username, limit, games: games.map(({ summary }) => ({ ...summary, imported: existing.has(summary.id) })),
    });
  }

  // Resolve IDs against the specified player's archive, never client-provided PGNs.
  const ids = new Set(body.ids);
  const selection = games.filter(({ summary }) => ids.has(summary.id));
  if (selection.length !== ids.size) throw importError("The list changed. Find games again and retry.", 409);
  const pending = selection.filter(({ summary }) => !existing.has(summary.id));
  const failed: string[] = [];
  const { imported, error } = await withQuota(user, "imports", pending.length, async () => {
    let imported = 0;
    let error: unknown;
    // Save older games first so the newest games lead My Games. Bound the
    // number of variation trees and database writes in flight at once.
    pending.reverse();
    for (let i = 0; i < pending.length; i += 5) {
      const results = await Promise.allSettled(pending.slice(i, i + 5).map(async (record) => {
        const { id } = record.summary;
        let game;
        try {
          game = archivedBoard(record);
        } catch {
          failed.push(id);
          return;
        }
        try {
          await Game.create({ ...game, userId });
          imported++;
        } catch (error) {
          // Concurrent imports race on the per-owner unique game index.
          if (typeof error === "object" && error && "code" in error && error.code === 11000) return;
          if (error instanceof Error && error.name === "ValidationError") { failed.push(id); return; }
          throw error;
        }
      }));
      const failure = results.find(result => result.status === "rejected");
      if (failure) {
        error = failure.reason;
        break;
      }
    }
    return { imported, error };
  }, result => result.imported);
  if (error) throw error;
  return NextResponse.json({ imported, skipped: ids.size - imported - failed.length, failed });
});
