"use client";

import { useCallback, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard, defaultDropSquareStyle, type PieceDropHandlerArgs } from "react-chessboard";

interface ChessBoardProps {
  position?: string;
  bestMove?: string;
  lastMove?: { from: string; to: string } | null;
  boardOrientation?: "white" | "black";
  isDraggable?: boolean;
  onPieceDrop?: (sourceSquare: string, targetSquare: string) => boolean;
}

const INITIAL_POSITION =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function ChessBoard({
  position = INITIAL_POSITION,
  bestMove,
  lastMove,
  boardOrientation = "white",
  isDraggable = true,
  onPieceDrop,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);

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
        // Capture: smooth circular border.
        styles[move.to] = {
          background:
            "radial-gradient(transparent 58%, rgba(0, 0, 0, 0.45) 90%)",
        };
      } else {
        // Empty destination: smooth circular dot.
        styles[move.to] = {
          background:
            "radial-gradient(rgba(0, 0, 0, 0.4) 20%, transparent 22%)",
        };
      }
    }

    if (lastMove) {
      for (const square of [lastMove.from, lastMove.to]) {
        styles[square] = {
          ...styles[square],
          backgroundColor:
            "color-mix(in srgb, var(--primary) 25%, transparent)",
          boxShadow: "inset 0 0 0 3px var(--primary)",
        };
      }
    }

    return styles;
  }, [selectedSquare, lastMove, legalMoves]);

  // Handle clicking a square.
  const handleSquareClick = useCallback(
    ({ square }: { square: string; piece: unknown }) => {
      const clickedSquare = square as Square;

      const chess = new Chess(position);
      const clickedPiece = chess.get(clickedSquare);

      // Nothing selected: select a friendly piece.
      if (!selectedSquare) {
        if (clickedPiece && clickedPiece.color === chess.turn()) {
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
      if (clickedPiece && clickedPiece.color === chess.turn()) {
        setSelectedSquare(clickedSquare);
        return;
      }

      // Check whether the destination is legal.
      const isLegalMove = legalMoves.some((move) => move.to === clickedSquare);

      if (isLegalMove) {
        const accepted = onPieceDrop?.(selectedSquare, clickedSquare) ?? false;

        if (accepted) {
          setSelectedSquare(null);
        }

        return;
      }

      // Invalid square: clear selection.
      setSelectedSquare(null);
    },
    [position, selectedSquare, legalMoves, onPieceDrop],
  );

  // Preserve drag-and-drop.
  const handlePieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs) => {
      setSelectedSquare(null);

      if (!onPieceDrop || !targetSquare) {
        return false;
      }

      return onPieceDrop(sourceSquare, targetSquare);
    },
    [onPieceDrop],
  );

  // Chessboard configuration.
  const chessboardOptions = useMemo(
    () => ({
      dropSquareStyle:{
        boxShadow: "inset 0 0 0 3px var(--primary)"
      },
      position,
      boardOrientation,
      allowDragging: isDraggable,

      showNotation: true,
      showAnimations: true,
      animationDurationInMs: 200,

      onPieceDrop: handlePieceDrop,
      onSquareClick: handleSquareClick,

      arrows: bestMove
        ? [
            {
              startSquare: bestMove.substring(0, 2) as Square,
              endSquare: bestMove.substring(2, 4) as Square,
              color: "var(--blue)",
            },
          ]
        : undefined,

      squareStyles,

      boardStyle: {
        borderRadius: "8px",
        overflow: "hidden" as const,
      },

      darkSquareStyle: {
        backgroundColor: "#B58863",
      },

      lightSquareStyle: {
        backgroundColor: "#F0D9B5",
      },
    }),
    [
      position,
      boardOrientation,
      isDraggable,
      handlePieceDrop,
      handleSquareClick,
      squareStyles,
      bestMove,
    ],
  );

  return (
    <div className="mx-auto w-full max-w-160">
      <Chessboard options={chessboardOptions} />
    </div>
  );
}
