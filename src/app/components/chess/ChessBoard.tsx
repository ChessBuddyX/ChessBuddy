
"use client";

import { useCallback, useMemo } from "react";
import { Chessboard , type PieceDropHandlerArgs } from "react-chessboard";

interface ChessBoardProps {
  position?: string;
  boardOrientation?: "white" | "black";
  isDraggable?: boolean;
  onPieceDrop?: (
    sourceSquare: string,
    targetSquare: string
  ) => boolean;
}

const INITIAL_POSITION =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function ChessBoard({
  position = INITIAL_POSITION,
  boardOrientation = "white",
  isDraggable = true,
  onPieceDrop,
}: ChessBoardProps) {
  const handlePieceDrop = useCallback(
    ({
      sourceSquare,
      targetSquare,
    }: PieceDropHandlerArgs) => {
      if (!onPieceDrop || !targetSquare ) {
        return false;
      }

      return onPieceDrop(sourceSquare, targetSquare);
    },
    [onPieceDrop]
  );

  const chessboardOptions = useMemo(
    () => ({
      position,
      boardOrientation,
      allowDragging: isDraggable,
      showNotation: true,
      showAnimations: true,
      animationDurationInMs: 200,
      onPieceDrop: handlePieceDrop,
      boardStyle: {
        borderRadius: "8px",
        overflow: "hidden" as const,
      },
      darkSquareStyle: {
        backgroundColor: "#779556",
      },
      lightSquareStyle: {
        backgroundColor: "#ebecd0",
      },
    }),
    [
      position,
      boardOrientation,
      isDraggable,
      handlePieceDrop,
    ]
  );

  return (
    <div className="mx-auto w-full max-w-160">
      <Chessboard options={chessboardOptions} />
    </div>
  );
}
