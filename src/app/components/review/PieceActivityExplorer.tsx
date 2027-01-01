"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Chess, SQUARES, type PieceSymbol, type Square } from "chess.js";
import { defaultPieces } from "react-chessboard";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { useAdaptivePieces } from "../chess/AdaptivePieces";
import { piecesFor } from "../chess/ChapterPieces";
import { useTheme } from "@/app/useTheme";
import ExplorerSection from "./ExplorerSection";
import type { PieceActivityAnalysis, ReviewPosition } from "@/types/game-review";
import { inspectPiece, pieceNames, pieceTurns, pieceTypes } from "./pieceActivity";

interface Props {
  activity?: PieceActivityAnalysis;
  color: "white" | "black";
  positions: ReviewPosition[];
  gameId: string;
}

const views = {
  targets: { label: "Attacks", color: "#a855f7" },
  attackers: { label: "Attacked by", color: "#f43f5e" },
  defenders: { label: "Guarded by", color: "#16a34a" },
  moves: { label: "Legal moves", color: "#0284c7" },
};
type View = keyof typeof views;

export default function PieceActivityExplorer({ activity, color, positions, gameId }: Props) {
  const { pieceTheme, boardState } = useTheme();
  const pieces = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme, color) : defaultPieces);
  const side = color === "white" ? "w" : "b";
  const history = useMemo(() => pieceTurns(positions, side), [positions, side]);
  const [type, setType] = useState<PieceSymbol>(() =>
    pieceTypes.find(piece => history[piece].length) ?? "k"
  );
  const [index, setIndex] = useState(history[type][0]?.index ?? 0);
  const [picked, setPicked] = useState<Square | null>(null);
  const [view, setView] = useState<View | null>(null);
  const position = positions[index];
  const board = useMemo(() => position ? new Chess(position.fen) : null, [position]);
  const turn = history[type].find(item => item.index === index);
  const description = `Choose a piece to replay its moves, or select any ${color} piece on the board to inspect it.`;

  const score = activity && Math.round(activity.score);
  const summary = activity && (
    <div className="mt-4 space-y-3">
      {Object.entries({
        Mobility: activity.mobility,
        "Square Control": activity.squareControl,
        Centralization: activity.centralization,
        Coordination: activity.coordination,
        Outposts: activity.outposts,
        Restriction: activity.restriction,
      }).map(([label, value]) => (
        <div key={label}>
          <div className="mb-1 flex justify-between text-sm text-foreground/65">
            <span>{label}</span>
            <span className="tabular-nums text-foreground">{Math.round(value)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
            <div className="h-full rounded-full bg-purple" style={{ width: Math.max(0, Math.min(100, value)) + "%" }} />
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">Based on {activity.sampledPositions} sampled positions.</p>
    </div>
  );

  if (!position || !board) {
    return (
      <ExplorerSection title="Piece activity" description={description} score={score} accent="gold">
        {summary}
        <p className="mt-3 text-sm text-muted">Piece history is unavailable for this game.</p>
      </ExplorerSection>
    );
  }

  const squares = SQUARES.filter(square => {
    const piece = board.get(square);
    return piece?.color === side && piece.type === type;
  });
  const selected = picked ?? turn?.to ?? squares[0];
  const facts = selected && inspectPiece(board, selected);
  const selectedType = selected && board.get(selected)?.type;
  const activeView = view && facts?.[view] ? view
    : facts?.attackers.length ? "attackers"
    : facts?.targets.length ? "targets"
    : facts?.defenders.length ? "defenders"
    : facts?.moves?.length ? "moves" : "targets";
  const highlighted = facts?.[activeView] ?? [];
  const move = position.move;
  const moveLabel = move && index
    ? positions[index - 1].fen.split(" ")[5] + (move.color === "w" ? ". " : "... ") + move.san
    : "Starting position";

  function goTo(next: number) {
    setIndex(next);
    setPicked(null);
    setView(null);
  }

  function choosePiece(piece: PieceSymbol) {
    setType(piece);
    goTo(history[piece][0]?.index ?? 0);
  }

  function selectSquare(square: Square) {
    const piece = board?.get(square);
    if (piece?.color === side) {
      setType(piece.type);
      setPicked(square);
      setView(null);
    }
  }

  return (
    <ExplorerSection title="Piece activity" description={description} score={score} accent="gold">
      {summary}
      <div className="my-4 grid grid-cols-3 gap-2 lg:grid-cols-6">
        {pieceTypes.map(piece => {
          const Icon = pieces[side + piece.toUpperCase()];
          const count = history[piece].length;
          return (
            <button
              key={piece} type="button" aria-pressed={type === piece}
              onClick={() => choosePiece(piece)}
              className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-border bg-background/60 p-2 hover:border-gold/50 aria-pressed:border-gold aria-pressed:bg-gold/10 sm:flex-row sm:gap-2"
            >
              <span aria-hidden="true" data-board-state={boardState} className="size-9 shrink-0 rounded-lg bg-[#e6d8c6] p-0.5">
                <Icon svgStyle={{ width: "100%", height: "100%" }} />
              </span>
              <span className="text-xs font-semibold sm:text-left">
                {pieceNames[piece]}
                <span className="mt-0.5 block text-[11px] font-normal text-muted">
                  {count} {count === 1 ? "move" : "moves"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="mx-auto w-full min-w-0 max-w-96">
          <ChessBoard
            captureHistory={false}
            position={position.fen} boardOrientation={color} isDraggable={false}
            onInspectSquare={selectSquare}
            hintSquares={{ to: selected }}
            highlightedSquares={highlighted} highlightColor={views[activeView].color}
          />
          <div className="mt-3 flex items-center gap-2">
            <button type="button" aria-label="Previous position" disabled={!index}
              onClick={() => goTo(index - 1)} className="cursor-pointer rounded-lg border border-border p-2 disabled:opacity-30">
              <ChevronLeft size={16} />
            </button>
            <input type="range" aria-label="Game position" aria-valuetext={moveLabel}
              min={0} max={positions.length - 1} value={index}
              onChange={event => goTo(Number(event.target.value))}
              className="min-w-0 flex-1 cursor-pointer accent-gold" />
            <button type="button" aria-label="Next position" disabled={index === positions.length - 1}
              onClick={() => goTo(index + 1)} className="cursor-pointer rounded-lg border border-border p-2 disabled:opacity-30">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="font-mono text-foreground">{moveLabel}</span>
            <span>{board.turn() === "w" ? "White" : "Black"} to move</span>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div>
            <h4 className="mb-2 text-sm font-semibold">{pieceNames[type]} moves</h4>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
              {history[type].map(item => (
                <button key={item.index} type="button" aria-pressed={item.index === index}
                  title={item.from + " to " + item.to} onClick={() => goTo(item.index)}
                  className="cursor-pointer rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs hover:border-gold/50 aria-pressed:border-gold aria-pressed:text-gold">
                  {item.label}
                </button>
              ))}
              {!history[type].length && <p className="text-xs text-muted">No moves by this piece type in the game.</p>}
            </div>
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4" aria-live="polite">
            {facts && selectedType ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="mr-auto font-semibold text-gold">{pieceNames[selectedType]} on {selected}</h4>
                  {squares.length > 1 && squares.map(square => (
                    <button type="button" key={square} aria-pressed={selected === square}
                      onClick={() => selectSquare(square)}
                      className="cursor-pointer rounded-md border border-border px-2 py-1 font-mono text-xs aria-pressed:border-gold aria-pressed:text-gold">
                      {square}
                    </button>
                  ))}
                </div>
                {turn && turn.to === selected && (
                  <p className="text-xs text-muted">
                    {pieceNames[type]} moved from {turn.from} to {turn.to}{move?.promotion ? " and promoted to a " + pieceNames[selectedType].toLowerCase() : ""}.
                    {" "}
                    <button
                      type="button" className="cursor-pointer text-gold hover:underline"
                      onClick={() => {
                        setIndex(turn.index - 1);
                        setPicked(turn.from);
                        setView("moves");
                      }}
                    >
                      See options before this move
                    </button>
                  </p>
                )}
                <p className="text-sm leading-6">{facts.insight}</p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(views) as View[]).map(key => facts[key] && (
                    <button key={key} type="button" aria-pressed={activeView === key} onClick={() => setView(key)}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs aria-pressed:border-foreground/60 aria-pressed:bg-foreground/10">
                      <span className="size-2 rounded-full" style={{ backgroundColor: views[key].color }} />
                      {views[key].label} ({facts[key].length})
                    </button>
                  ))}
                </div>
                <p className="text-xs leading-5 text-muted">
                  {highlighted.length ? highlighted.map(square => {
                    const piece = board.get(square);
                    return piece && activeView !== "moves" ? pieceNames[piece.type] + " on " + square : square;
                  }).join(" · ") : "No squares to highlight for this view."}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted">No {color} {pieceNames[type].toLowerCase()} is on the board here. Choose another piece or move back through the game.</p>
            )}
          </div>
          <Link href={`/games/${gameId}?nodeId=${encodeURIComponent(position.nodeId)}`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-gold hover:underline">
            Open this position in game <ExternalLink size={14} />
          </Link>
        </div>
      </div>
    </ExplorerSection>
  );
}
