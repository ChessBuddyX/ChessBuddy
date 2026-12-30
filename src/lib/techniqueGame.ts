import { Chess } from "chess.js";
import type { Setup, Technique } from "./techniques";

export type Attempt = { id: string; setup: Setup; moves: string[] };
export type LearnAnswer = { id: string; move: string } | Attempt;

export function startingFen(drill: Technique, setup: Setup) {
  if (drill.group === "checkmates") {
    if (typeof setup === "number" && drill.positions[setup]) return drill.positions[setup];
  } else {
    if (setup === "lesson") return drill.fen;
    if (setup === "challenge") return drill.challenge;
  }
  throw new Error("Unknown practice position");
}

export function tryId(drill: Technique) {
  return drill.id + "-try";
}

export function resultFor(game: Chess, drill: Technique) {
  if (game.isCheckmate()) {
    const passed = game.turn() !== drill.fen.split(" ")[1];
    return { passed, reason: passed ? "Checkmate. You won!" : "Stockfish delivered checkmate." };
  }
  if (!game.isDraw()) return null;
  const reason = game.isStalemate() ? "Stalemate" :
    game.isInsufficientMaterial() ? "Insufficient material" :
    game.isThreefoldRepetition() ? "Threefold repetition" : "Fifty-move rule";
  return { passed: drill.goal === "Draw", reason };
}

export function replay(fen: string, moves: readonly string[]) {
  const game = new Chess(fen);
  for (const move of moves) {
    if (game.isGameOver() || game.move(move).lan !== move) throw new Error("Invalid game history");
  }
  return game;
}

export function passedAttempt(drill: Technique, attempt: Attempt) {
  try {
    const game = replay(startingFen(drill, attempt.setup), attempt.moves);
    return attempt.id === tryId(drill) && resultFor(game, drill)?.passed === true;
  } catch {
    return false;
  }
}
