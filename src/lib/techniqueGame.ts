import { Chess } from "chess.js";
import type { CalculationAnswer } from "./calculation";
import type { VisionAnswer } from "./visualization";
import type { Technique } from "./techniques";

export type Attempt = { id: string; setup: number; moves: string[] };
export type LearnAnswer = { id: string; move: string; plan?: number } | Attempt | CalculationAnswer | VisionAnswer;

export function tryId(drill: Technique) {
  return drill.id + "-try";
}

// Only resolve the selected board. The opening belongs to playback and Analysis,
// so the saved game and its repetition history start with the player's turn.
export function practicePosition(drill: Technique, setup: number) {
  if (!Number.isInteger(setup) || setup < 0 || setup >= drill.positions.length) {
    throw new Error("Unknown practice position");
  }
  if (drill.group === "checkmates") return { fen: drill.positions[setup] };
  const [initialFen, opening] = drill.positions[setup];
  const { from, to, after } = new Chess(initialFen).move(opening);
  return { fen: after, initialFen, lastMove: { from, to } };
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
    const game = replay(practicePosition(drill, attempt.setup).fen, attempt.moves);
    return attempt.id === tryId(drill) && resultFor(game, drill)?.passed === true;
  } catch {
    return false;
  }
}
