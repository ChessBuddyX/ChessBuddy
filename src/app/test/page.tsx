"use client";

import { useEffect, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs } from "react-chessboard";
import Engine from "../stockfish/engine";
import EvalBar from "../components/Engine/EvalBar";

import {
  ArrowUpDown,
  Check,
  ChessKnight,
  Cpu,
  Moon,
  RotateCcw,
  Sun,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { themes, palettes } from "../themes";
import { useTheme } from "../useTheme";
import StyleGallery from "./StyleGallery";

export default function ThemeStudio() {
  const { theme, setTheme, matchBoard, setMatchBoard } = useTheme();
  const [flipped, setFlipped] = useState(false);
  const [light, dark] = matchBoard ? theme.board : palettes.Walnut;
  const engineRef = useRef<Engine | null>(null);

  const [chessGame] = useState(() => new Chess());

  const [chessPosition, setChessPosition] = useState(chessGame.fen());
  const [positionEvaluation, setPositionEvaluation] = useState(0);
  const [depth, setDepth] = useState(10);
  const [bestLine, setBestLine] = useState("");
  const [possibleMate, setPossibleMate] = useState("");

  useEffect(() => {
    const engine = new Engine();
    engineRef.current = engine;

    return () => {
      engine.terminate();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const unsubscribe = engine.onMessage(
      ({ positionEvaluation, possibleMate, pv, depth }) => {
        if (depth && depth < 10) return;

        if (positionEvaluation) {
          const evaluation = Number(positionEvaluation) / 100;
          setPositionEvaluation(
            (chessGame.turn() === "w" ? 1 : -1) * evaluation,
          );
        }

        if (pv) setPossibleMate(possibleMate ?? "");
        if (depth) setDepth(depth);
        if (pv) setBestLine(pv);
      },
    );

    if (chessGame.isGameOver() || chessGame.isDraw()) {
      engine.stop();
      return unsubscribe;
    }

    engine.evaluatePosition(chessPosition, 20, 1);

    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [chessPosition, chessGame]);

  function refreshPosition() {
    engineRef.current?.stop();
    setChessPosition(chessGame.fen());
    setPossibleMate("");
    setPositionEvaluation(0);
    setBestLine("");
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs) {
    if (!targetSquare) return false;

    try {
      chessGame.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });

      refreshPosition();

      return true;
    } catch {
      return false;
    }
  }

  const bestMove = bestLine.split(" ")[0];

  const chessboardOptions = {
    arrows: bestMove
      ? [
          {
            startSquare: bestMove.substring(0, 2) as Square,
            endSquare: bestMove.substring(2, 4) as Square,
            color: "var(--primary)",
          },
        ]
      : undefined,
    lightSquareStyle: { backgroundColor: light },
    darkSquareStyle: { backgroundColor: dark },
    darkSquareNotationStyle: { color: light },
    lightSquareNotationStyle: { color: dark },
    boardOrientation: flipped ? ("black" as const) : ("white" as const),
    position: chessPosition,
    onPieceDrop,
    id: "analysis-board",
    boardStyle: {
      borderRadius: "8px",
      width: "100%",
    },
  };

  const actionStyle =
    "rounded-lg p-2 text-muted hover:bg-surface-elevated hover:text-foreground disabled:opacity-40 enabled:cursor-pointer";
  const turn = chessGame.turn() === "w" ? "White" : "Black";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-280 items-center gap-3 px-4 py-4 sm:px-8">
          <ChessKnight className="text-primary" size={30} />
          <Link href="/" className="text-xl font-bold tracking-tight">ChessBuddy</Link>
          <span aria-live="polite" className="ml-auto hidden sm:block rounded-full bg-surface-elevated px-3 py-1 text-xs font-medium text-muted">
            {theme.name}
          </span>
          <Link className="ml-auto text-sm font-medium text-primary hover:underline sm:ml-1" href="/games">
            My games
          </Link>
        </div>
      </header>
      <section aria-label="Theme studio" className="mx-auto grid max-w-280 items-start gap-7 px-4 py-6 sm:px-8 lg:grid-cols-[1fr_410px] lg:gap-12 lg:py-10">
        <section
          className="mx-auto w-full max-w-150"
          aria-label="Live board preview"
        >
          <div className="mb-3 flex items-center gap-2">
            <span
              className={`size-3 rounded-full border border-gray-400 ${turn === "White" ? "bg-white" : "bg-black"}`}
            />
            <strong className="mr-auto text-sm">
              {chessGame.isCheckmate()
                ? "Checkmate"
                : chessGame.isDraw()
                  ? "Draw"
                  : `${turn} to move`}
            </strong>
            <button
              className={actionStyle}
              title="Flip board"
              onClick={() => setFlipped(!flipped)}
            >
              <ArrowUpDown size={18} />
            </button>
            <button
              className={actionStyle}
              title="Undo move"
              disabled={!chessGame.history().length}
              onClick={() => {
                chessGame.undo();
                refreshPosition();
              }}
            >
              <Undo2 size={18} />
            </button>
            <button
              className={actionStyle}
              disabled={!chessGame.history().length}
              title="Reset board"
              onClick={() => {
                chessGame.reset();
                refreshPosition();
              }}
            >
              <RotateCcw size={18} />
            </button>
          </div>
          <div className="flex items-stretch gap-3">
            <div className="flex [--background:#12151a] [--surface:#22262c] [--surface-elevated:#343940] [--foreground:#fff] [--cream:#eee] [--gold:var(--primary)] [--purple:var(--primary)]">
              <EvalBar
                height="auto"
                showScore={false}
                orientation={chessboardOptions.boardOrientation}
                evaluation={positionEvaluation}
                mate={possibleMate ? Number(possibleMate) : null}
              />
            </div>
            <div className="min-w-0 flex-1">
              <Chessboard options={chessboardOptions} />
            </div>
          </div>
          <p className="mt-4 text-center text-sm text-muted">
            Drag a piece to play. The arrow shows Stockfish’s best move.
          </p>
        </section>
        <section className="mx-auto w-full max-w-150">
          <h1 className="text-3xl font-semibold tracking-tight">
            Theme studio
          </h1>
          <p className="mt-2 text-sm text-muted">
            Changes apply across ChessBuddy and are saved in this browser.
          </p>
          <div
            role="group"
            aria-label="Themes"
            className="mt-6 grid grid-cols-2 gap-3"
          >
            {themes.map((option) => {
              const selected = option === theme;
              const Icon = option.light ? Sun : Moon;
              return (
                <button
                  key={option.name}
                  aria-pressed={selected}
                  onClick={() => setTheme(option)}
                  className="cursor-pointer rounded-xl border border-border bg-surface p-3 text-left hover:bg-surface-elevated aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
                >
                  <span data-theme={option.name} className="flex h-11 overflow-hidden rounded-md border border-border">
                    {[
                      "var(--background)",
                      "var(--surface-elevated)",
                      option.board[1],
                      option.board[0],
                      "var(--primary)",
                    ].map((color) => (
                      <span
                        key={color}
                        className="flex-1"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                  <span className="mt-3 flex items-center gap-2 text-sm font-medium">
                    <Icon className="text-muted" size={15} />
                    {option.name}
                    {selected && (
                      <Check className="ml-auto text-primary" size={17} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <label className="my-5 flex cursor-pointer items-center justify-between text-sm">
            Match boards to theme across the app
            <input
              type="checkbox"
              role="switch"
              checked={matchBoard}
              onChange={(e) => setMatchBoard(e.target.checked)}
              className="h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full border border-border bg-surface-elevated p-0.75 before:block before:size-4 before:rounded-full before:bg-muted checked:bg-primary checked:before:translate-x-4 checked:before:bg-primary-foreground"
            />
          </label>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2">
              <Cpu className="text-primary" size={19} />
              <h2 className="font-semibold">Stockfish</h2>
              <span className="mr-auto text-xs text-muted">
                Depth {bestLine ? depth : "–"}
              </span>
              <strong className="rounded-md bg-primary px-2 py-1 font-mono text-sm text-primary-foreground">
                {chessGame.isGameOver()
                  ? "End"
                  : !bestLine
                    ? "…"
                    : possibleMate
                      ? `#${possibleMate}`
                      : `${positionEvaluation > 0 ? "+" : ""}${positionEvaluation.toFixed(2)}`}
              </strong>
            </div>
            <p className="mt-4 text-xs font-medium text-muted">Best line</p>
            <p className="mt-1 font-mono text-sm">
              {bestLine.split(" ").slice(0, 6).join(" ") ||
                (chessGame.isGameOver() ? "Game over" : "Analyzing…")}
            </p>
          </section>
        </section>
      </section>
      <StyleGallery light={light} dark={dark} />
    </main>
  );
}
