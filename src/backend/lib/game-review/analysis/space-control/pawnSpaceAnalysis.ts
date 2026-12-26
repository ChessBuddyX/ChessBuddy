
import { Chess, SQUARES } from "chess.js";

import {
  buildLegalInfluenceMap,
  type SpaceColor,
} from "@/backend/lib/game-review/analysis/space-control/squareInfluence";

export interface PawnSpaceResult {
  score: number;
  advancedPawns: number;
  supportedAdvancedPawns: number;
  weakAdvancedPawns: number;
  pawnControlledSquares: number;
  passedPawns: number;
}

const clamp = (value: number): number =>
  Math.max(0, Math.min(100, value));

function isSupportedByPawn(
  chess: Chess,
  square: string,
  color: SpaceColor,
): boolean {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const supportRank = rank + (color === "w" ? -1 : 1);

  for (const offset of [-1, 1]) {
    const supportFile = file + offset;

    if (supportFile < 0 || supportFile > 7) continue;
    if (supportRank < 1 || supportRank > 8) continue;

    const supportSquare =
      `${String.fromCharCode(97 + supportFile)}${supportRank}`;

    const piece = chess.get(
      supportSquare as Parameters<Chess["get"]>[0],
    );

    if (piece?.type === "p" && piece.color === color) {
      return true;
    }
  }

  return false;
}

function isPassedPawn(
  chess: Chess,
  square: string,
  color: SpaceColor,
): boolean {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const board = chess.board();

  for (let fileOffset = -1; fileOffset <= 1; fileOffset++) {
    const enemyFile = file + fileOffset;

    if (enemyFile < 0 || enemyFile > 7) continue;

    for (let rankIndex = 0; rankIndex < 8; rankIndex++) {
      const enemyRank = 8 - rankIndex;
      const isAhead =
        color === "w" ? enemyRank > rank : enemyRank < rank;

      if (!isAhead) continue;

      const piece = board[rankIndex]?.[enemyFile];

      if (piece?.type === "p" && piece.color !== color) {
        return false;
      }
    }
  }

  return true;
}

export function analyzePawnSpace(
  fen: string,
  color: SpaceColor,
): PawnSpaceResult {
  const chess = new Chess(fen);
  const influence = buildLegalInfluenceMap(fen);

  let totalPawns = 0;
  let advancedPawns = 0;
  let supportedAdvancedPawns = 0;
  let passedPawns = 0;

  const controlledSquares = new Set<string>();

  for (const square of SQUARES) {
    const piece = chess.get(square);

    if (!piece || piece.type !== "p" || piece.color !== color) {
      continue;
    }

    totalPawns++;

    const rank = Number(square[1]);
    const advanced = color === "w" ? rank >= 4 : rank <= 5;

    if (advanced) {
      advancedPawns++;

      if (isSupportedByPawn(chess, square, color)) {
        supportedAdvancedPawns++;
      }
    }

    if (isPassedPawn(chess, square, color)) {
      passedPawns++;
    }

    const targets =
      influence.byColor[color].get(square) ?? new Set<string>();

    for (const target of targets) {
      const targetRank = Number(target[1]);
      const enemyHalf = color === "w"
        ? targetRank >= 5
        : targetRank <= 4;

      if (enemyHalf) controlledSquares.add(target);
    }
  }

  const weakAdvancedPawns = Math.max(
    0,
    advancedPawns - supportedAdvancedPawns,
  );

  const advancementScore = totalPawns === 0
    ? 0
    : clamp((advancedPawns / Math.min(totalPawns, 4)) * 100);

  const supportScore = advancedPawns === 0
    ? 50
    : clamp((supportedAdvancedPawns / advancedPawns) * 100);

  const territoryScore = clamp(
    (controlledSquares.size / 10) * 100,
  );

  const passedPawnScore = clamp(
    (passedPawns / Math.max(1, totalPawns)) * 100,
  );

  const score = clamp(
    advancementScore * 0.25 +
    supportScore * 0.30 +
    territoryScore * 0.25 +
    passedPawnScore * 0.20,
  );

  return {
    score: Number(score.toFixed(2)),
    advancedPawns,
    supportedAdvancedPawns,
    weakAdvancedPawns,
    pawnControlledSquares: controlledSquares.size,
    passedPawns,
  };
}
