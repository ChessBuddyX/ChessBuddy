"use client";
import { useAdaptivePieces } from "./AdaptivePieces";

import { useToTReaction } from "../useToTReaction";
import { useMoveSound } from "@/app/hooks/chess/useMoveSound";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import { premoveTargets } from "@/lib/premoves";
import { usePremoves } from "./usePremoves";
import CapturedPieces, { estimateCaptures, type CaptureMove } from "./CapturedPieces";

import { palettes } from "../../themes";
import { mobilePalettes, useBoardPreferences, type Preferences } from "./BoardSettings";
import { useTheme } from "../../useTheme";
import { piecesFor } from "./ChapterPieces";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Chess, type Square } from "chess.js";
import {
  Chessboard,
  defaultPieces,
  type ChessboardOptions,
  type PieceDropHandlerArgs,
} from "react-chessboard";
import { Crown, TrendingUp, AlertTriangle, BookOpen, X } from "lucide-react";

export type MoveAccuracy =
  | "Wrong"
  | "Blunder"
  | "Mistake"
  | "Inaccuracy"
  | "Good"
  | "Book"
  | "Best"
  | "Great"
  | "Brilliant";

export type PromotionPiece = "q" | "r" | "b" | "n";

interface PendingPromotion {
  from: Square;
  to: Square;
  color: "w" | "b";
  position: string;
}

const PROMOTION_PIECES: {
  piece: PromotionPiece;
  code: "Q" | "R" | "B" | "N";
  label: string;
}[] = [
  { piece: "q", code: "Q", label: "Queen" },
  { piece: "r", code: "R", label: "Rook" },
  { piece: "b", code: "B", label: "Bishop" },
  { piece: "n", code: "N", label: "Knight" },
];

const symbols = Object.fromEntries(
  Object.entries({
    wK: "♚",
    wQ: "♛",
    wR: "♜",
    wB: "♝",
    wN: "♞",
    wP: "♟",
    bK: "♚",
    bQ: "♛",
    bR: "♜",
    bB: "♝",
    bN: "♞",
    bP: "♟",
  }).map(([key, glyph]) => [
    key,
    () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden>
        <text
          x="50"
          y="80"
          textAnchor="middle"
          fontFamily="DejaVu Sans, Segoe UI Symbol, serif"
          fontSize="88"
          fill={key[0] === "w" ? "#fffaf2" : "#1a1524"}
          stroke="#1a1524"
          strokeWidth="1.6"
        >
          {glyph}
        </text>
      </svg>
    ),
  ]),
);

interface ChessBoardProps {
  playerNames?: import("@/types/chess/game").GameMetadata;
  onPlayerNameChange?: (side: "white" | "black", name: string) => void;
  // Only alternate capture previews render their own rows.
  captureHistory?: readonly CaptureMove[] | false;
  prefs?: Preferences;
  colors?: readonly string[];
  position?: string;
  bestMove?: string;
  threatMove?: string;
  moveAccuracy?: MoveAccuracy;
  lastMove?: { from: string; to: string } | null;
  hintSquares?: { from?: string; to?: string } | null;
  boardOrientation?: "white" | "black";
  isDraggable?: boolean;
  /** The player controls the side facing them, including while the opponent thinks. */
  allowPremoves?: boolean;
  onInspectSquare?: (square: Square) => void;
  onPieceDrop?: (
    sourceSquare: string,
    targetSquare: string,
    promotion?: PromotionPiece,
  ) => boolean;
  showAccuracy?: boolean;
  enableToT?: boolean;
  solved?: boolean;
  className?: string;
  highlightedSquares?: string[];
  highlightColor?: string;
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
        className="size-[58%] shrink-0"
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
        className="size-[58%] shrink-0"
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
        className="size-[58%] shrink-0"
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
        className="size-[58%] shrink-0"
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
  Wrong: {
    color: "#EF4444",
    background: "rgba(239, 68, 68, 0.22)",
    symbol: (
      <X className="size-[62%] shrink-0" strokeWidth={3} aria-hidden="true" />
    ),
  },
};

export function useBoardAppearance(
  orientation: "white" | "black",
  suppliedPrefs?: Preferences,
  suppliedColors?: readonly string[],
) {
  const mobile = useMediaQuery("(width < 64rem)");
  const [savedPrefs] = useBoardPreferences(mobile);
  const prefs = suppliedPrefs ?? savedPrefs;
  const { boardColors, boardState, boardSurface: surface, matchBoard, boardTheme, pieceTheme, preferences } = useTheme();
  const colors = matchBoard ? boardColors : suppliedColors ?? (mobile ? mobilePalettes : palettes)[prefs.palette];
  const pieces = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme, orientation) : prefs.symbols ? symbols : defaultPieces, colors);
  return { prefs, colors, pieces, boardState, surface, boardTheme, pieceTheme, preferences };
}

export default function ChessBoard({
  playerNames,
  onPlayerNameChange,
  captureHistory,
  position = INITIAL_POSITION,
  bestMove,
  threatMove,
  moveAccuracy,
  lastMove,
  hintSquares,
  boardOrientation = "white",
  isDraggable = true,
  allowPremoves = false,
  onInspectSquare,
  onPieceDrop,
  showAccuracy,
  enableToT,
  solved,
  prefs: suppliedPrefs,
  colors: suppliedColors,
  className = "",
  highlightedSquares,
  highlightColor = "#facc15",
}: ChessBoardProps) {
  const { prefs, colors, pieces, boardState, surface, boardTheme: chapterTheme, pieceTheme, preferences } =
    useBoardAppearance(boardOrientation, suppliedPrefs, suppliedColors);
  useMoveSound(position, prefs.sound);
  useToTReaction(enableToT && showAccuracy && lastMove ? moveAccuracy : undefined,
    enableToT && lastMove ? position : undefined, enableToT && solved);
  const touch = useMediaQuery("(pointer: coarse)");
  const turn = position.split(" ")[1];
  const player = allowPremoves && isDraggable && !solved && onPieceDrop
    ? boardOrientation === "white" ? "w" : "b" : undefined;
  const animated = prefs.motion && (typeof window === "undefined" ||
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const animationMs = preferences?.flags?.includes("Animated boards") ? 370 : touch ? 145 : 200;
  const { waiting, executing, moves: premoves, pieces: preview, enqueue, cancel } =
    usePremoves(position, player, animated ? animationMs : 0, onPieceDrop);
  const displayPosition = premoves && preview ? preview : position;
  const interactive = isDraggable && !executing;
  const [selection, setSelection] = useState<{ position: ChessboardOptions["position"]; square: Square } | null>(null);
  const selectedSquare = selection?.position === displayPosition ? selection.square : null;
  const setSelectedSquare = useCallback((square: Square | null) => {
    setSelection(square ? { position: displayPosition, square } : null);
  }, [displayPosition]);
  const [pendingPromotion, setPendingPromotion] =
    useState<PendingPromotion | null>(null);

  const activePromotion =
    pendingPromotion && pendingPromotion.position === position
      ? pendingPromotion
      : null;

  const findPromotionMove = useCallback(
    (sourceSquare: string, targetSquare: string): "w" | "b" | null => {
      try {
        const chess = new Chess(position);
        const moves = chess.moves({
          square: sourceSquare as Square,
          verbose: true,
        });

        const promotionMove = moves.find(
          (move) => move.to === targetSquare && Boolean(move.promotion),
        );

        return promotionMove ? chess.turn() : null;
      } catch {
        return null;
      }
    },
    [position],
  );

  const handleSelectPromotion = useCallback(
    (piece: PromotionPiece) => {
      if (!activePromotion) return;

      onPieceDrop?.(activePromotion.from, activePromotion.to, piece);
      setPendingPromotion(null);
      setSelectedSquare(null);
    },
    [activePromotion, onPieceDrop, setSelectedSquare],
  );

  useEffect(() => {
    if (!activePromotion) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPendingPromotion(null);
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "q" || key === "r" || key === "b" || key === "n") {
        event.preventDefault();
        handleSelectPromotion(key);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePromotion, handleSelectPromotion]);

  // Calculate legal moves for the selected piece.
  const legalMoves = useMemo(() => {
    if (!selectedSquare) return [];
    if (waiting && preview) return premoveTargets(position, preview, selectedSquare);

    try {
      const chess = new Chess(position);

      return chess.moves({
        square: selectedSquare,
        verbose: true,
      });
    } catch {
      return [];
    }
  }, [position, selectedSquare, waiting, preview]);

  // Generate highlighting styles.
  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {};

    if (selectedSquare) {
      styles[selectedSquare] = {
        boxShadow: touch ? "inset 0 0 0 100px color-mix(in srgb, var(--primary) 69%, transparent)" : "inset 0 0 0 3px var(--primary)",
        ...(!touch && { backgroundColor: "color-mix(in srgb, var(--primary) 15%, transparent)" }),
      };
    }

    for (const move of prefs.legal ? legalMoves : []) {
      styles[move.to] = {
        backgroundImage: move.captured
          ? "radial-gradient(transparent 58%, rgba(0, 0, 0, 0.45) 90%)"
          : "radial-gradient(rgba(0, 0, 0, 0.4) 20%, transparent 22%)",
      };
    }

    if (lastMove) {
      for (const square of [lastMove.from, lastMove.to]) {
        if (touch) {
          if (square !== selectedSquare) {
            styles[square] = { ...styles[square], boxShadow: "inset 0 0 0 100px #ffdb427a" };
          }
          continue;
        }
        styles[square] = {
          ...styles[square],
          backgroundColor:
            "color-mix(in srgb, var(--primary) 25%, transparent)",
          boxShadow: "inset 0 0 0 3px var(--primary)",
        };
      }
    }

    if (hintSquares?.from) {
      styles[hintSquares.from] = {
        ...styles[hintSquares.from],
        backgroundColor: "color-mix(in srgb, var(--purple) 32%, transparent)",
        boxShadow: "inset 0 0 0 3px var(--purple)",
      };
    }

    if (hintSquares?.to) {
      styles[hintSquares.to] = {
        ...styles[hintSquares.to],
        backgroundColor: "color-mix(in srgb, var(--gold) 32%, transparent)",
        boxShadow: "inset 0 0 0 3px var(--gold)",
      };
    }

    if (activePromotion) {
      for (const square of [activePromotion.from, activePromotion.to]) {
        styles[square] = {
          ...styles[square],
          backgroundColor: "color-mix(in srgb, var(--purple) 30%, transparent)",
          boxShadow: "inset 0 0 0 3px var(--purple)",
        };
      }
    }

    for (const square of highlightedSquares ?? []) {
      styles[square] = {
        ...styles[square],
        backgroundColor: `color-mix(in srgb, ${highlightColor} 38%, transparent)`,
        boxShadow: `inset 0 0 0 3px ${highlightColor}`,
      };
    }
    for (const { from, to } of premoves ?? []) {
      for (const square of [from, to]) {
        if (square === selectedSquare) continue;
        styles[square] = {
          ...styles[square],
          backgroundColor: "rgba(239, 68, 68, 0.32)",
          boxShadow: "inset 0 0 0 3px #ef4444",
        };
      }
    }
    return styles;
  }, [
    premoves,
    selectedSquare,
    lastMove,
    legalMoves,
    prefs.legal,
    highlightedSquares,
    highlightColor,
    hintSquares,
    activePromotion,
    touch,
  ]);

  // Clicks and drops share promotion and premove handling.
  const movePiece = useCallback((from: Square, to: Square) => {
    if (!interactive || !onPieceDrop || from === to) return false;
    if (waiting) return enqueue(from, to);
    const color = findPromotionMove(from, to);
    if (color) {
      setPendingPromotion({ from, to, color, position });
      setSelectedSquare(null);
      return false;
    }
    return onPieceDrop(from, to);
  }, [interactive, onPieceDrop, waiting, enqueue, findPromotionMove, position, setSelectedSquare]);

  const handleSquareClick = useCallback(
    ({ square }: { square: string; piece: unknown }) => {
      if (!interactive) {
        if (executing) return cancel();
        onInspectSquare?.(square as Square);
        return;
      }

      if (activePromotion) {
        setPendingPromotion(null);
        return;
      }

      const clickedSquare = square as Square;

      const color = preview ? preview[clickedSquare]?.pieceType[0] : new Chess(position).get(clickedSquare)?.color;
      const own = color === (player ?? turn);

      if (!selectedSquare) {
        if (own) setSelectedSquare(clickedSquare);
        else if (premoves) cancel();
        return;
      }

      if (clickedSquare === selectedSquare) {
        setSelectedSquare(null);
        return;
      }

      if (legalMoves.some((move) => move.to === clickedSquare)) {
        if (movePiece(selectedSquare, clickedSquare)) setSelectedSquare(null);
        return;
      }

      setSelectedSquare(own ? clickedSquare : null);
    },
    [
      interactive,
      executing,
      cancel,
      preview,
      player,
      turn,
      premoves,
      onInspectSquare,
      activePromotion,
      position,
      selectedSquare,
      setSelectedSquare,
      legalMoves,
      movePiece,
    ],
  );

  // Preserve drag-and-drop.
  const handlePieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs) => {
      setSelectedSquare(null);

      return !!targetSquare && movePiece(sourceSquare as Square, targetSquare as Square);
    },
    [movePiece, setSelectedSquare],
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
  const chessboardOptions = useMemo<ChessboardOptions>(
    () => ({
      dropSquareStyle: {
        boxShadow: "inset 0 0 0 3px var(--primary)",
      },
      position: displayPosition,
      boardOrientation,
      allowDragging: interactive && !activePromotion,
      canDragPiece: ({ piece }) => piece.pieceType[0] === (player ?? turn),
      onSquareRightClick: premoves ? cancel : undefined,
      ...(touch && {
        dragActivationDistance: 5,
        draggingPieceStyle: {
          transform: "translateY(-40%) scale(1.46)",
          filter: "drop-shadow(0 6px 4px #0006)",
        },
        onPieceDrag: ({ square }) => setSelectedSquare(square as Square),
        onPieceDragCancel: () => setSelectedSquare(null),
      }),

      pieces,
      showNotation: prefs.coordinates,
      showAnimations: animated,
      animationDurationInMs: premoves && waiting ? 0 : animationMs,

      onPieceDrop: handlePieceDrop,
      onSquareClick: handleSquareClick,

      arrows: [
        { move: bestMove, color: "var(--blue)" },
        { move: threatMove, color: "#ef3038" },
      ].flatMap(({ move, color }) => move ? [{
        startSquare: move.slice(0, 2) as Square,
        endSquare: move.slice(2, 4) as Square,
        color,
      }] : []),

      squareStyles,

      boardStyle: {
        ...surface,
        borderRadius: "8px",
        overflow: pieceTheme && "staunton" in pieceTheme && pieceTheme.staunton ? "visible" : "hidden",
      },

      darkSquareStyle: {
        backgroundColor: surface ? "transparent" : colors[1],
        backgroundImage: chapterTheme?.texture,
      },

      lightSquareStyle: {
        backgroundColor: surface ? "transparent" : colors[0],
        backgroundImage: chapterTheme?.texture,
      },
      darkSquareNotationStyle: { color: colors[0] },
      lightSquareNotationStyle: { color: colors[1] },
      ...((chapterTheme || pieceTheme) && {
        alphaNotationStyle: { fontSize: "clamp(8px, 2.5cqw, 12px)", right: 1, bottom: 0 },
        numericNotationStyle: { fontSize: "clamp(8px, 2.5cqw, 12px)", left: 1, top: 0 },
      }),
    }),
    [
      displayPosition,
      boardOrientation,
      interactive,
      player,
      turn,
      premoves,
      cancel,
      waiting,
      animated,
      animationMs,
      touch,
      activePromotion,
      setSelectedSquare,
      handlePieceDrop,
      handleSquareClick,
      squareStyles,
      colors,
      pieces,
      pieceTheme,
      chapterTheme,
      surface,
      prefs,
      bestMove,
      threatMove,
    ],
  );

  const promotionLayout = useMemo(() => {
    if (!activePromotion) return null;

    const file = activePromotion.to.charCodeAt(0) - 97;
    const col = boardOrientation === "white" ? file : 7 - file;
    const isTopEdge =
      (boardOrientation === "white" && activePromotion.color === "w") ||
      (boardOrientation === "black" && activePromotion.color === "b");

    return {
      left: `${col * 12.5}%`,
      isTopEdge,
      color: activePromotion.color,
    };
  }, [activePromotion, boardOrientation]);

  const board = (
    <div
      data-playable={isDraggable}
      data-buddy-fen={position}
      data-board-state={boardState}
      className={`neo-board relative @container mx-auto aspect-square w-full max-w-160 rounded-lg ${className}`}
    >
      <Chessboard options={chessboardOptions} />
      {premoves && <span className="sr-only" role="status">
        {premoves.length} {premoves.length === 1 ? "premove" : "premoves"} queued.
        Right-click, tap an empty square or press Escape to cancel.
      </span>}

      {/* Move Accuracy Overlay */}
      {showAccuracy && accuracyOverlay && (
        <div
          role="img" aria-label={moveAccuracy === "Wrong" ? "Wrong move" : "Move rated " + moveAccuracy}
          className="pointer-events-none absolute z-10 flex items-center justify-center"
          style={{
            left: accuracyOverlay.left,
            top: accuracyOverlay.top,
            width: "12.5%",
            height: "12.5%",
            backgroundColor: accuracyOverlay.background,
            boxShadow: `inset 0 0 0 2px ${accuracyOverlay.color}`,
          }}
        >
          <div
            className="absolute top-[-14%] right-[-14%] flex size-[36%] min-h-4.5 min-w-4.5 items-center justify-center rounded-full border-[1.5px] border-background/85 font-bold leading-none text-white shadow-md"
            style={{
              backgroundColor: accuracyOverlay.color,
              fontSize: "clamp(9px, 2.2cqw, 14px)",
            }}
          >
            {accuracyOverlay.symbol}
          </div>
        </div>
      )}

      {/* Promotion Piece Selector */}
      {promotionLayout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose promotion piece"
          onClick={() => setPendingPromotion(null)}
          className="absolute inset-0 z-20 rounded-lg bg-background/60 backdrop-blur-[1.5px]"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className={`absolute flex h-[50%] w-[12.5%] max-lg:inset-0! max-lg:m-auto max-lg:h-16 max-lg:w-[96%] max-lg:flex-row! gap-0.5 rounded-xl border border-gold/55 bg-surface-elevated/95 p-1 shadow-[0_14px_34px_rgba(0,0,0,0.7),0_0_24px_color-mix(in_srgb,var(--purple)_22%,transparent)] ${
              promotionLayout.isTopEdge
                ? "top-0 flex-col"
                : "bottom-0 flex-col-reverse"
            }`}
            style={{ left: promotionLayout.left }}
          >
            {PROMOTION_PIECES.map((item) => {
              const PieceGraphic =
                pieces[`${promotionLayout.color}${item.code}`];

              return (
                <button
                  key={item.piece}
                  type="button"
                  onClick={() => handleSelectPromotion(item.piece)}
                  aria-label={`Promote to ${item.label}`}
                  title={`${item.label} (${item.code})`}
                  className="flex min-h-0 flex-1 cursor-pointer items-center justify-center rounded-lg transition-all hover:bg-gold/20 hover:ring-1 hover:ring-gold/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  {PieceGraphic ? (
                    <PieceGraphic svgStyle={{ width: "86%", height: "86%" }} />
                  ) : (
                    <span className="text-sm font-bold text-cream">
                      {item.code}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
  if (captureHistory === false) return board;

  const captures = captureHistory ?? estimateCaptures(position);
  const estimated = captureHistory === undefined;
  const top = boardOrientation === "white" ? "b" : "w";
  const bottom = top === "b" ? "w" : "b";
  return (
    <>
      <CapturedPieces pieces={pieces} playerNames={playerNames} onPlayerNameChange={onPlayerNameChange} moves={captures} estimated={estimated} side={top} active={isDraggable && turn === top} />
      {board}
      <CapturedPieces pieces={pieces} playerNames={playerNames} onPlayerNameChange={onPlayerNameChange} moves={captures} estimated={estimated} side={bottom} active={isDraggable && turn === bottom} />
    </>
  );
}
