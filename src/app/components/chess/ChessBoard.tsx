
"use client";

import { useCallback, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Chess, type Square } from "chess.js";
import {
  Chessboard,
  type PieceDropHandlerArgs,
} from "react-chessboard";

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
  const [selectedSquare, setSelectedSquare] =
    useState<Square | null>(null);

  // Calculate legal moves for the selected piece.
  const legalMoves = useMemo(() => {
    if (!selectedSquare) return [];

    try {
      const chess = new Chess(position);

      return chess.moves({
        square: selectedSquare,
        verbose: true,
      });
    } catch {
      return [];
    }
  }, [position, selectedSquare]);

  // Generate highlighting styles.
  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {};

    // Highlight selected square.
    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: "color-mix(in srgb, var(--primary) 15%, transparent)",
        boxShadow: "inset 0 0 0 3px var(--primary)",
      };
    }

    // Highlight legal destination squares.
    for (const move of legalMoves) {
      if (move.captured) {
        // Capture: green circular border.
        styles[move.to] = {
          background:
            "radial-gradient(transparent 55%, rgba(34, 197, 94, 0.8) 56%)",
        };
      } else {
        // Empty destination: green dot.
        styles[move.to] = {
          background:
            "radial-gradient(rgba(0, 0, 0, 0.4) 22%, transparent 5%)",
        };
      }
    }

    return styles;
  }, [selectedSquare, legalMoves]);

  // Handle clicking a square.
  const handleSquareClick = useCallback(
    ({ square }: { square: string; piece: unknown }) => {
      const clickedSquare = square as Square;

      const chess = new Chess(position);
      const clickedPiece = chess.get(clickedSquare);

      // Nothing selected: select a friendly piece.
      if (!selectedSquare) {
        if (
          clickedPiece &&
          clickedPiece.color === chess.turn()
        ) {
          setSelectedSquare(clickedSquare);
        }

        return;
      }

      // Clicking selected square deselects it.
      if (clickedSquare === selectedSquare) {
        setSelectedSquare(null);
        return;
      }

      // Clicking another friendly piece changes selection.
      if (
        clickedPiece &&
        clickedPiece.color === chess.turn()
      ) {
        setSelectedSquare(clickedSquare);
        return;
      }

      // Check whether the destination is legal.
      const isLegalMove = legalMoves.some(
        (move) => move.to === clickedSquare
      );

      if (isLegalMove) {
        const accepted =
          onPieceDrop?.(selectedSquare, clickedSquare) ??
          false;

        if (accepted) {
          setSelectedSquare(null);
        }

        return;
      }

      // Invalid square: clear selection.
      setSelectedSquare(null);
    },
    [position, selectedSquare, legalMoves, onPieceDrop]
  );

  // Preserve drag-and-drop.
  const handlePieceDrop = useCallback(
    ({
      sourceSquare,
      targetSquare,
    }: PieceDropHandlerArgs) => {
      setSelectedSquare(null);

      if (!onPieceDrop || !targetSquare) {
        return false;
      }

      return onPieceDrop(sourceSquare, targetSquare);
    },
    [onPieceDrop]
  );

  // Chessboard configuration.
  const chessboardOptions = useMemo(
    () => ({
      position,
      boardOrientation,
      allowDragging: isDraggable,

      showNotation: true,
      showAnimations: true,
      animationDurationInMs: 200,

      onPieceDrop: handlePieceDrop,
      onSquareClick: handleSquareClick,

      squareStyles,

      boardStyle: {
        borderRadius: "8px",
        overflow: "hidden" as const,
      },

      darkSquareStyle: {
        backgroundColor: "#F0D9B5",
      },

      lightSquareStyle: {
        backgroundColor: "#B58863",
      },
    }),
    [
      position,
      boardOrientation,
      isDraggable,
      handlePieceDrop,
      handleSquareClick,
      squareStyles,
    ]
  );

  return (
    <div className="mx-auto w-full max-w-160">
      <Chessboard options={chessboardOptions} />
    </div>
  );
}
