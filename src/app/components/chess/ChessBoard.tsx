"use client";

import { useCallback, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs } from "react-chessboard";
import {
  Sparkles,
  Star,
  Crown,
  TrendingUp,
  AlertTriangle,
  CircleAlert,
  XCircle,
  BookOpen,
} from "lucide-react";

type MoveAccuracy =
  | "Blunder"
  | "Mistake"
  | "Inaccuracy"
  | "Good"
  | "Book"
  | "Best"
  | "Great"
  | "Brilliant";

interface ChessBoardProps {
  position?: string;
  bestMove?: string;
  moveAccuracy?: MoveAccuracy;
  lastMove?: { from: string; to: string } | null;
  boardOrientation?: "white" | "black";
  isDraggable?: boolean;
  onPieceDrop?: (sourceSquare: string, targetSquare: string) => boolean;
  showAccuracy?: boolean;
}

const INITIAL_POSITION =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const ACCURACY_STYLES: Record<
  MoveAccuracy,
  { color: string; background: string; symbol: ReactNode }
> = {
  Brilliant: {
    color: "#38D9C5",
    background: "rgba(56, 217, 197, 0.20)",
    symbol: "!!",
  },
  Great: {
    color: "#62A6D9",
    background: "rgba(98, 166, 217, 0.20)",
    symbol: "!",
  },
  Best: {
    color: "#80B83D",
    background: "rgba(128, 184, 61, 0.20)",
    symbol: (
      <Crown
        className="size-3.5 shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Book: {
    color: "#D5A052",
    background: "rgba(213, 160, 82, 0.22)",
    symbol: (
      <BookOpen
        className="size-3.5 shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Good: {
    color: "#A4C77B",
    background: "rgba(164, 199, 123, 0.20)",
    symbol: (
      <TrendingUp
        className="size-3.5 shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Inaccuracy: {
    color: "#E9B84C",
    background: "rgba(233, 184, 76, 0.22)",
    symbol: "?!",
  },
  Mistake: {
    color: "#E79538",
    background: "rgba(231, 149, 56, 0.22)",
    symbol: (
      <AlertTriangle
        className="size-3.5 shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Blunder: {
    color: "#D9534F",
    background: "rgba(217, 83, 79, 0.22)",
    symbol: "??",
  },
};

export default function ChessBoard({
  position = INITIAL_POSITION,
  bestMove,
  moveAccuracy,
  lastMove,
  boardOrientation = "white",
  isDraggable = true,
  onPieceDrop,
  showAccuracy,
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

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: "color-mix(in srgb, var(--primary) 15%, transparent)",
        boxShadow: "inset 0 0 0 3px var(--primary)",
      };
    }

    for (const move of legalMoves) {
      if (move.captured) {
        styles[move.to] = {
          background:
            "radial-gradient(transparent 58%, rgba(0, 0, 0, 0.45) 90%)",
        };
      } else {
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

      if (!selectedSquare) {
        if (clickedPiece && clickedPiece.color === chess.turn()) {
          setSelectedSquare(clickedSquare);
        }

        return;
      }

      if (clickedSquare === selectedSquare) {
        setSelectedSquare(null);
        return;
      }

      if (clickedPiece && clickedPiece.color === chess.turn()) {
        setSelectedSquare(clickedSquare);
        return;
      }

      const isLegalMove = legalMoves.some((move) => move.to === clickedSquare);

      if (isLegalMove) {
        const accepted = onPieceDrop?.(selectedSquare, clickedSquare) ?? false;

        if (accepted) {
          setSelectedSquare(null);
        }

        return;
      }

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

  // Calculate accuracy overlay position.
  const accuracyOverlay = useMemo(() => {
    if (!lastMove || !moveAccuracy) return null;

    const { to } = lastMove;
    const file = to.charCodeAt(0) - 97;
    const rank = Number(to[1]);

    const col = boardOrientation === "white" ? file : 7 - file;

    const row = boardOrientation === "white" ? 8 - rank : rank - 1;

    return {
      left: `${col * 12.5}%`,
      top: `${row * 12.5}%`,
      ...ACCURACY_STYLES[moveAccuracy],
    };
  }, [lastMove, moveAccuracy, boardOrientation]);

  // Chessboard configuration.
  const chessboardOptions = useMemo(
    () => ({
      dropSquareStyle: {
        boxShadow: "inset 0 0 0 3px var(--primary)",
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
    <div className="relative mx-auto w-full max-w-160 aspect-square">
      <Chessboard options={chessboardOptions} />

      {/* Move Accuracy Overlay */}
      {showAccuracy && accuracyOverlay && (
        <div
          className="absolute pointer-events-none flex items-center justify-center"
          style={{
            left: accuracyOverlay.left,
            top: accuracyOverlay.top,
            width: "12.5%",
            height: "12.5%",
            backgroundColor: accuracyOverlay.background,
            boxShadow: `0 4px 12px ${accuracyOverlay.color}80`,
            zIndex: 10,
          }}
        >
          <div
            className="absolute top-[-10] right-[-10] flex items-center justify-center rounded-full font-bold shadow-md border p-3"
            style={{
              width: "34%",
              height: "34%",
              minWidth: "18px",
              minHeight: "18px",
              backgroundColor: accuracyOverlay.color,
              color: "#fff",
              fontSize: "clamp(9px, 1.5vw, 15px)",
              lineHeight: 1,
            }}
          >
            {accuracyOverlay.symbol}
          </div>
        </div>
      )}
    </div>
  );
}
