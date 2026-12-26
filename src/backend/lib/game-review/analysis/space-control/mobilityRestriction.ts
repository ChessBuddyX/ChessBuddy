
import { Chess, SQUARES } from "chess.js";

import type { SpaceColor } from "@/backend/lib/game-review/analysis/space-control/squareInfluence";

export interface MobilityRestrictionResult {
  score: number;
  opponentLegalMoves: number;
  estimatedMobilityCapacity: number;
  mobilityRatio: number;
  restrictedPieces: number;
  opponentPieceCount: number;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function setFenTurn(fen: string, color: SpaceColor): string {
  const fields = fen.trim().split(/\s+/);

  if (fields.length < 6) {
    throw new Error("Invalid FEN supplied to mobility analysis.");
  }

  fields[1] = color;
  return fields.join(" ");
}

function expectedMobility(type: string): number {
  switch (type) {
    case "p": return 2;
    case "n": return 6;
    case "b": return 10;
    case "r": return 10;
    case "q": return 16;
    case "k": return 6;
    default: return 1;
  }
}

export function analyzeMobilityRestriction(
  fen: string,
  attackingColor: SpaceColor,
): MobilityRestrictionResult {
  const opponent: SpaceColor =
    attackingColor === "w" ? "b" : "w";

  const chess = new Chess(setFenTurn(fen, opponent));
  const legalMoves = chess.moves({ verbose: true });

  const movesByPiece = new Map<string, number>();

  for (const move of legalMoves) {
    movesByPiece.set(
      move.from,
      (movesByPiece.get(move.from) ?? 0) + 1,
    );
  }

  let opponentPieceCount = 0;
  let estimatedMobilityCapacity = 0;
  let restrictedPieces = 0;

  for (const square of SQUARES) {
    const piece = chess.get(square);

    if (!piece || piece.color !== opponent) continue;

    opponentPieceCount++;

    const capacity = expectedMobility(piece.type);
    const actual = movesByPiece.get(square) ?? 0;

    estimatedMobilityCapacity += capacity;

    if (actual / capacity < 0.25) {
      restrictedPieces++;
    }
  }

  const opponentLegalMoves = legalMoves.length;

  const mobilityRatio = estimatedMobilityCapacity === 0
    ? 0
    : opponentLegalMoves / estimatedMobilityCapacity;

  const suppression = clamp((1 - mobilityRatio) * 100);

  const restrictedPieceRatio = opponentPieceCount === 0
    ? 0
    : (restrictedPieces / opponentPieceCount) * 100;

  const score = clamp(
    suppression * 0.70 +
    restrictedPieceRatio * 0.30,
  );

  return {
    score: Number(score.toFixed(2)),
    opponentLegalMoves,
    estimatedMobilityCapacity,
    mobilityRatio: Number(mobilityRatio.toFixed(3)),
    restrictedPieces,
    opponentPieceCount,
  };
}
