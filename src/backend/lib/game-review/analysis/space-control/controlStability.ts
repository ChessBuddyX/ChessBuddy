
import { Chess, SQUARES } from "chess.js";

import {
  buildLegalInfluenceMap,
  type SpaceColor,
} from "@/backend/lib/game-review/analysis/space-control/squareInfluence";

export interface ControlStabilityResult {
  score: number;
  stableSquares: number;
  contestedSquares: number;
  unstableFriendlyPieces: number;
  defendedFriendlyPieces: number;
  attackedFriendlyPieces: number;
}

const clamp = (value: number): number =>
  Math.max(0, Math.min(100, value));

export function analyzeControlStability(
  fen: string,
  color: SpaceColor,
): ControlStabilityResult {
  const chess = new Chess(fen);
  const influence = buildLegalInfluenceMap(fen);
  const opponent: SpaceColor = color === "w" ? "b" : "w";

  let stableSquares = 0;
  let contestedSquares = 0;
  let squareSamples = 0;

  let defendedFriendlyPieces = 0;
  let attackedFriendlyPieces = 0;
  let unstableFriendlyPieces = 0;

  for (const square of SQUARES) {
    const ownAttackers =
      influence.bySquare[color].get(square)?.size ?? 0;

    const enemyAttackers =
      influence.bySquare[opponent].get(square)?.size ?? 0;

    if (ownAttackers === 0) continue;

    squareSamples++;

    if (enemyAttackers > 0) {
      contestedSquares++;
    }

    // Stable influence requires a local numerical advantage.
    if (ownAttackers > enemyAttackers) {
      stableSquares++;
    }
  }

  for (const square of SQUARES) {
    const piece = chess.get(square);

    if (!piece || piece.color !== color || piece.type === "k") {
      continue;
    }

    const ownDefenders = chess.isAttacked(square, color) ? 1 : 0;
const enemyAttackers = chess.isAttacked(square, opponent) ? 1 : 0;

    if (ownDefenders > 0) {
      defendedFriendlyPieces++;
    }

    if (enemyAttackers > 0) {
      attackedFriendlyPieces++;

      if (ownDefenders <= enemyAttackers) {
        unstableFriendlyPieces++;
      }
    }
  }

  const squareStability = squareSamples === 0
    ? 50
    : (stableSquares / squareSamples) * 100;

  const pieceSafety = attackedFriendlyPieces === 0
    ? 100
    : 100 -
      (unstableFriendlyPieces / attackedFriendlyPieces) * 100;

  const score = clamp(
    squareStability * 0.65 +
    pieceSafety * 0.35,
  );

  return {
    score: Number(score.toFixed(2)),
    stableSquares,
    contestedSquares,
    unstableFriendlyPieces,
    defendedFriendlyPieces,
    attackedFriendlyPieces,
  };
}
