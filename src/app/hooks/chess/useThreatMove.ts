"use client";

import { Chess } from "chess.js";
import { useMemo } from "react";
import useChessEngine from "./useChessEngine";

// A null move gives the opponent the turn and expires en passant.
// Never pass in check or change the actual move tree.
export function getThreatPosition(fen: string) {
  const position = new Chess(fen);
  if (position.isCheck() || position.isGameOver()) return null;
  position.move(null);
  if (position.isGameOver()) return null;
  return { fen: position.fen(), turn: position.turn() };
}

export function useThreatMove(fen: string, enabled: boolean) {
  const position = useMemo(
    () => enabled ? getThreatPosition(fen) : null,
    [enabled, fen],
  );
  const { topMoves } = useChessEngine({
    enabled: !!position,
    fen: position?.fen ?? "",
    turn: position?.turn ?? "w",
    multiPV: 1,
    maxDepth: 14,
  });
  return topMoves[0]?.move;
}
