import { Chess } from "chess.js";
import type { ClientSession } from "mongoose";
import Game from "@/backend/models/Game";
import TrainingDay, { type Exercise } from "@/backend/models/TrainingDay";
import { practiceCatalog as catalog } from "@/backend/lib/puzzles/practiceCatalog";
import type { ReviewedGame } from "./performance";
import type { dailyTraining } from "./dailyTraining";

type Drill = ReturnType<typeof dailyTraining>[number];

async function reviewedPosition(userId: string, drill: Drill, reviews: ReviewedGame[], used: Set<string>) {
  const url = new URL(drill.href, "https://chessbuddy.local");
  const gameId = url.pathname.split("/")[2];
  const review = reviews.find(item => String(item.gameId) === gameId);
  if (!review || !review.playerColor || review.playerColor === "study") return;
  const game = await Game.findOne({ userId, _id: gameId }).select("nodes").lean();
  if (!game) return;
  const target = url.searchParams.get("nodeId");
  // A skill report links to the whole game. Prefer a mistake over a routine move.
  const choices = [...review.moves.entries()];
  const priority = (result: string) => result === "blunder" ? 2 : result === "mistake" ? 1 : 0;
  if (!target) choices.sort((a,b) => priority(b[1].classification) - priority(a[1].classification));
  for (const [i, move] of choices) {
    const node = move.ply === 1 ? "root" : review.moves[i - 1]?.nodeId;
    if (!node || (target && target !== node) || !move.bestMoveUci) continue;
    const nodes = game.nodes as unknown as Record<string, { fen: string }>;
    const fen = nodes[node]?.fen;
    if (!fen || used.has(fen) || fen.split(" ")[1] !== review.playerColor[0]) continue;
    try {
      const board = new Chess(fen);
      if (!board.moves({ verbose: true }).some(m => m.lan === move.bestMoveUci)) continue;
      return { ...drill, fen, answer: move.bestMoveUci };
    } catch {
      // A saved review may refer to a position edited since the analysis.
    }
  }
}

function warmup(drill: Drill, now: Date, slot: number, used: Set<string>): Exercise {
  const start = Math.floor(now.getTime() / 86400000) * 2 + slot;
  for (let i = 0; i < catalog.length; i++) {
    const puzzle = catalog[(start + i) % catalog.length];
    const board = new Chess(puzzle.initialFen);
    const [setup, answer] = puzzle.moves.split(" ");
    board.move(setup);
    const fen = board.fen();
    if (!used.has(fen)) return {
      name: drill.href.startsWith("/puzzles") ? drill.name.replace("Solve a house", "Find the move") : "Find the strongest move",
      reason: "Warm-up · Play the best move in this position",
      href: "/puzzles?tab=practice", fen, answer,
    };
  }
  throw new Error("No training position available");
}

// The caller passes a validated, canonical ObjectId. Keep the other exercise in
// its original slot so a deletion cannot transfer completion to a different drill.
export async function removeGameTraining(userId: string, gameId: string, session: ClientSession | null) {
  const href = new RegExp("^/games/" + gameId + "(?:[/?#]|$)");
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const filter = { userId, "exercises.href": href };
  await TrainingDay.updateMany({ ...filter, day: { $ne: day } },
    { $pull: { exercises: { href } } }, { session: session ?? undefined });
  const today = await TrainingDay.findOne({ ...filter, day }).session(session).lean();
  if (!today) return;

  const used = new Set(today.exercises.map(item => item.fen));
  for (const [slot, item] of today.exercises.entries()) {
    if (!href.test(item.href)) continue;
    const replacement = warmup(item, now, slot, used);
    used.add(replacement.fen);
    const path = "exercises." + slot;
    await TrainingDay.updateOne({ _id: today._id, userId, [path + ".href"]: item.href },
      { $set: { [path]: replacement } }, { session: session ?? undefined });
  }
}

export async function assignedTraining(userId: string, now: Date, drills: Drill[], reviews: ReviewedGame[]) {
  const key = { userId, day: now.toISOString().slice(0, 10) };
  let saved = await TrainingDay.findOne(key).lean();
  if (!saved) {
    const exercises: Exercise[] = [];
    const used = new Set<string>();
    for (const drill of drills) {
      const position = drill.href.startsWith("/games/")
        ? await reviewedPosition(userId, drill, reviews, used) : undefined;
      const exercise = position ?? warmup(drill, now, exercises.length, used);
      used.add(exercise.fen);
      exercises.push(exercise);
    }
    saved = await TrainingDay.findOneAndUpdate(key, { $setOnInsert: { exercises } },
      { upsert: true, new: true }).lean();
  }
  if (!saved) throw new Error("Unable to load training");
  // A saved exercise can outlive a change to Study only or a side correction.
  const used = new Set(saved.exercises.map(exercise => exercise.fen));
  for (const [slot, exercise] of saved.exercises.entries()) {
    const gameId = /^\/games\/([^/?#]+)/.exec(exercise.href)?.[1];
    if (!gameId) continue;
    const side = reviews.find(review => String(review.gameId) === gameId)?.playerColor;
    if (side && side !== "study" && side[0] === exercise.fen.split(" ")[1]) continue;
    const replacement = warmup(exercise, now, slot, used);
    used.add(replacement.fen);
    const path = "exercises." + slot + ".";
    // Update just this position, preserving any concurrent completion.
    await TrainingDay.updateOne({ ...key, [path + "href"]: exercise.href }, {
      $set: Object.fromEntries(Object.entries(replacement).map(([field, value]) => [path + field, value])),
    });
    Object.assign(exercise, replacement);
  }
  return saved.exercises.map(({ name, reason, href, fen, completedAt }, slot) => ({
    name, reason, href, fen, slot, day: key.day, done: !!completedAt,
  }));
}
