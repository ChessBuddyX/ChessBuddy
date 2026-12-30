"use client";

import { useMemo } from "react";
import { useMoveSound } from "@/app/hooks/chess/useMoveSound";
import { Chess } from "chess.js";
import { defaultPieces } from "react-chessboard";
import { useTheme } from "../../useTheme";
import { useAdaptivePieces } from "../chess/AdaptivePieces";
import { piecesFor } from "../chess/ChapterPieces";

interface OpeningMiniBoardProps {
  pgn: string;
  orientation?: "white" | "black";
  className?: string;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export default function OpeningMiniBoard({
  pgn,
  orientation = "white",
  className = "",
}: OpeningMiniBoardProps) {
  const { boardColors, boardState, boardSurface, matchBoard, boardTheme: chapterTheme, pieceTheme } = useTheme();
  const lightSquareColor = matchBoard
    ? boardColors[0]
    : "var(--board-light, #F0D9B5)";
  const darkSquareColor = matchBoard
    ? boardColors[1]
    : "var(--board-dark, #B58863)";

  const pieces = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme, orientation) : defaultPieces, [lightSquareColor, darkSquareColor]);
  const { squares, lastMove, fen } = useMemo(() => {
    const chess = new Chess();
    let last: { from: string; to: string } | null = null;

    if (pgn.trim()) {
      try {
        chess.loadPgn(pgn);
        const history = chess.history({ verbose: true });
        const latest = history[history.length - 1];
        if (latest) {
          last = { from: latest.from, to: latest.to };
        }
      } catch {
        chess.reset();
      }
    }

    const board = chess.board();
    const cells: {
      square: string;
      isLight: boolean;
      isHighlighted: boolean;
      pieceKey: keyof typeof defaultPieces | null;
    }[] = [];

    for (let visualRow = 0; visualRow < 8; visualRow++) {
      for (let visualCol = 0; visualCol < 8; visualCol++) {
        const boardRow = orientation === "white" ? visualRow : 7 - visualRow;
        const boardCol = orientation === "white" ? visualCol : 7 - visualCol;
        const rank = 8 - boardRow;
        const file = FILES[boardCol];
        const square = `${file}${rank}`;
        const piece = board[boardRow]?.[boardCol] ?? null;
        const pieceKey = piece
          ? (`${piece.color}${piece.type.toUpperCase()}` as keyof typeof defaultPieces)
          : null;

        cells.push({
          square,
          isLight: (boardRow + boardCol) % 2 === 0,
          isHighlighted:
            last !== null && (last.from === square || last.to === square),
          pieceKey,
        });
      }
    }

    return { squares: cells, lastMove: last, fen: chess.fen() };
  }, [pgn, orientation]);
  useMoveSound(fen);

  return (
    <div
      data-board-state={boardState} style={boardSurface}
      aria-label={`Chessboard preview after ${pgn}${lastMove ? ` (last move ${lastMove.from} to ${lastMove.to})` : ""}`}
      className={`grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-xl border border-border shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${className}`}
    >
      {squares.map((cell) => {
        const PieceGraphic = cell.pieceKey ? pieces[cell.pieceKey] : null;

        return (
          <div
            key={cell.square}
            className="relative flex items-center justify-center"
            style={{
              backgroundColor: boardSurface ? "transparent" : cell.isLight ? lightSquareColor : darkSquareColor,
              backgroundImage: chapterTheme?.texture,
            }}
          >
            {cell.isHighlighted && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--gold) 42%, transparent)",
                }}
              />
            )}

            {PieceGraphic && (
              <span className="relative z-10 flex size-[86%] items-center justify-center">
                <PieceGraphic svgStyle={{ width: "100%", height: "100%" }} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
