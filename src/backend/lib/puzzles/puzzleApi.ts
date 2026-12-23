import { Chess } from "chess.js";

import type { ParsedPuzzle } from "@/backend/lib/puzzles/parseLichessPuzzle";

export function getPuzzleDateKey(date = new Date()): string {
  // UTC date key, matching the global Lichess daily puzzle.
  return date.toISOString().slice(0, 10);
}

export function getPuzzleSideToMove(fen: string): "w" | "b" {
  return new Chess(fen).turn();
}

export function toLichessPuzzleResponse(
  puzzle: ParsedPuzzle,
  databaseId?: string,
) {
  return {
    ...puzzle,
    ...(databaseId ? { databaseId } : {}),
  };
}

export function isValidUciLine(
  fen: string,
  moves: string[],
): boolean {
  if (!moves.length) return false;

  try {
    const chess = new Chess(fen);

    for (const uci of moves) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
        return false;
      }

      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] as "q" | "r" | "b" | "n" } : {}),
      });
    }

    return true;
  } catch {
    return false;
  }
}

export function getMistakeDifficulty(
  classification: "inaccuracy" | "mistake" | "blunder",
): "easy" | "medium" | "hard" {
  if (classification === "inaccuracy") return "easy";
  if (classification === "mistake") return "medium";
  return "hard";
}

export function getMistakeRating(expectedPointsLoss: number): number {
  return Math.max(
    100,
    Math.min(4000, Math.round(1000 + expectedPointsLoss * 100)),
  );
}