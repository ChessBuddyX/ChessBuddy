import { randomUUID } from "node:crypto";
import { levelUnlocks } from "@/lib/rewards";
import { Chess } from "chess.js";
import { NextResponse } from "next/server";
import { practiceCatalog as catalog } from "../puzzles/practiceCatalog";
import { LEVEL_SIZE } from "../training/personal";
import type { Overlay } from "@/lib/developer";
import { scope, type Player } from "./scope";
import User from "@/backend/models/User";
import { audit } from "../auth/devAccess";

const levelCount = catalog.length / LEVEL_SIZE;
// A virtual batch has its own IDs so a stale preview can never submit a
// completion against the player's real assigned practice queue.
export function practiceBatch(settings: Overlay, requested: number) {
  const completed = settings.completed ?? 0;
  const currentLevel = Math.min(completed + 1, levelCount);
  const batchNumber = requested || currentLevel;
  const offset = (batchNumber - 1) * LEVEL_SIZE;
  const entries = catalog.slice(offset, offset + LEVEL_SIZE);
  const locked = batchNumber > currentLevel;
  const puzzles = locked ? [] : entries.map((entry, index) => {
    const game = new Chess(entry.initialFen);
    const [setup, ...solution] = entry.moves.split(" ");
    const { from, to } = game.move(setup);
    return {
      id: entry.id, databaseId: "preview-" + (offset + index), initialFen: entry.initialFen, fen: game.fen(),
      rating: entry.rating - 100, lichessRating: entry.rating, themes: entry.themes, plays: entry.plays,
      solution, initialPly: 0, lastMove: { from, to }, completedAt: null,
      completed: batchNumber <= completed || index < (settings.houses?.length ?? 0),
    };
  });
  return { success: true, puzzles, currentLevel, batchNumber, levelCount, due: [], newLevel: false,
    lockedRatings: locked ? entries.map(entry => entry.rating - 100) : [],
    puzzleRating: settings.rating ?? 300 + completed * 100, assignedAt: null,
    completedCount: puzzles.filter(p => p.completed).length, totalCount: LEVEL_SIZE };
}

export async function completePreview(user: Player, puzzleId: string, moves: string[]) {
  const { filter, target } = scope(user);
  const path = "developer." + target;
  const owner = await User.findOne(filter).select(path + ".settings").lean();
  const settings = owner?.developer?.[target]?.settings;
  const stale = () => NextResponse.json({ message: "Reload the village to see current progress." }, { status: 409 });
  if (settings?.completed === undefined) return stale();
  const houses = settings.houses ?? [];
  const index = settings.completed * LEVEL_SIZE + houses.length;
  if (puzzleId !== "preview-" + index || !catalog[index]) return stale();
  const solution = catalog[index].moves.split(" ").slice(1);
  if (solution.length !== moves.length || solution.some((m, i) => moves[i] !== m)) return stale();
  const complete = houses.length + 1 === LEVEL_SIZE;
  const completed = settings.completed + Number(complete);
  const ids = complete ? levelUnlocks(completed).filter(id => !settings.overrides?.[id] || settings.overrides[id] === "Auto") : [];
  const now = Date.now();
  const update = await User.updateOne({
    ...filter, [path + ".settings.completed"]: settings.completed,
    [path + ".settings.houses"]: settings.houses ?? { $exists: false },
  }, {
    $set: { [path + ".settings.completed"]: completed, [path + ".settings.houses"]: complete ? [] : [...houses, puzzleId] },
    $inc: { [path + ".revision"]: 1 }, $push: {
      ...audit(target + " · Practice preview house " + (index + 1)),
      ...(ids.length && { [path + ".notices"]: { $each: [{
        id: randomUUID(), ids, pending: ids, unread: true, at: now, created: now,
        popup: false, sound: false, animation: false, seen: true,
      }], $position: 0 } }),
    },
  });
  if (!update.matchedCount) return stale();
  return NextResponse.json({ success: true, solved: true, milestone: complete ? 300 + completed * 100 : undefined });
}
