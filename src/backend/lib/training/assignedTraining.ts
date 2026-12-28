import { Chess } from "chess.js";
import Game from "@/backend/models/Game";
import TrainingDay, { type Exercise } from "@/backend/models/TrainingDay";
import catalog from "@/backend/lib/puzzles/village.json";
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
  return saved.exercises.map(({ name, reason, href, fen, completedAt }, slot) => ({
    name, reason, href, fen, slot, day: key.day, done: !!completedAt,
  }));
}
