
import { Chess } from "chess.js";
import type { MoveAccuracy, PromotionPiece } from "@/app/components/chess/ChessBoard";

const PUZZLE_PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function isPromotionPiece(
  value: string | undefined,
): value is PromotionPiece {
  return (
    value === "q" ||
    value === "r" ||
    value === "b" ||
    value === "n"
  );
}

function getSideMaterialDiff(
  game: Chess,
  color: "w" | "b",
): number {
  let diff = 0;

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue;

      const value = PUZZLE_PIECE_VALUE[piece.type] ?? 0;

      diff += piece.color === color ? value : -value;
    }
  }

  return diff;
}

export function classifyPuzzleMove(
  fenBeforeMove: string,
  remainingSolution: string[],
): MoveAccuracy {
  if (remainingSolution.length < 2) {
    return "Best";
  }

  let sim: Chess;

  try {
    sim = new Chess(fenBeforeMove);
  } catch {
    return "Best";
  }

  const mover = sim.turn();
  const beforeDiff = getSideMaterialDiff(sim, mover);

  const firstUci = remainingSolution[0];
  const targetSquare = firstUci.slice(2, 4);

  let gainedByPlayed = 0;
  let lostOnReply = 0;
  let settledDiff: number | null = null;

  const limit = Math.min(remainingSolution.length, 8);

  for (let i = 0; i < limit; i++) {
    const uci = remainingSolution[i];

    const promotionCharacter = uci[4];

    if (
      promotionCharacter !== undefined &&
      !isPromotionPiece(promotionCharacter)
    ) {
      break;
    }

    try {
      const move = sim.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(isPromotionPiece(promotionCharacter)
          ? { promotion: promotionCharacter }
          : {}),
      });

      if (i === 0 && move.captured) {
        gainedByPlayed =
          PUZZLE_PIECE_VALUE[move.captured] ?? 0;
      }

      if (
        i === 1 &&
        move.captured &&
        move.to === targetSquare
      ) {
        lostOnReply =
          PUZZLE_PIECE_VALUE[move.captured] ?? 0;
      }

      if (i >= 1 && !move.captured) {
        settledDiff = getSideMaterialDiff(sim, mover);
      }
    } catch {
      break;
    }
  }

  const materialSacrifice =
    settledDiff !== null &&
    beforeDiff - settledDiff >= 2;

  const tacticalSacrifice =
    lostOnReply >= 3 &&
    lostOnReply - gainedByPlayed >= 2;

  return materialSacrifice || tacticalSacrifice
    ? "Brilliant"
    : "Best";
}
