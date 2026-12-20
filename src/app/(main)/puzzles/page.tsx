"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  ArrowRight,
  Eye,
  Lightbulb,
  LoaderCircle,
  Play,
  Puzzle,
  RotateCcw,
} from "lucide-react";
import { Chess } from "chess.js";

import ChessBoard, {
  type MoveAccuracy,
  type PromotionPiece,
} from "@/app/components/chess/ChessBoard";

interface PuzzleData {
  id: string;
  initialFen?: string;
  fen: string;
  rating: number;
  themes: string[];
  plays: number;
  solution: string[];
  initialPly: number;
  lastMove?: { from: string; to: string } | null;
}

type HintLevel = "none" | "piece" | "move";
type PuzzleOutcome = "playing" | "playing-solution" | "solved" | "solution";

const PUZZLE_PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function getSideMaterialDiff(game: Chess, color: "w" | "b"): number {
  let diff = 0;

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue;
      const val = PUZZLE_PIECE_VALUE[piece.type] ?? 0;
      diff += piece.color === color ? val : -val;
    }
  }

  return diff;
}

/**
 * Classifies a correct player puzzle move as "Brilliant" only when it performs
 * a genuine material or mating sacrifice along the remaining solution line.
 */
function classifyPuzzleMove(
  fenBeforeMove: string,
  remainingSolution: string[],
): MoveAccuracy {
  if (remainingSolution.length < 2) {
    return "Best";
  }

  let sim: Chess;
  try {
    sim = new Chess(fenBeforeMove);
  } catch {
    return "Best";
  }

  const mover = sim.turn();
  const beforeDiff = getSideMaterialDiff(sim, mover);
  const firstUci = remainingSolution[0];
  const targetSquare = firstUci.slice(2, 4);

  let gainedByPlayed = 0;
  let lostOnReply = 0;
  let settledDiff: number | null = null;

  const limit = Math.min(remainingSolution.length, 8);

  for (let i = 0; i < limit; i++) {
    const uci = remainingSolution[i];

    try {
      const mv = sim.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] as PromotionPiece } : {}),
      });

      if (i === 0 && mv.captured) {
        gainedByPlayed = PUZZLE_PIECE_VALUE[mv.captured] ?? 0;
      }

      if (i === 1 && mv.captured && mv.to === targetSquare) {
        lostOnReply = PUZZLE_PIECE_VALUE[mv.captured] ?? 0;
      }

      if (i >= 1 && !mv.captured) {
        settledDiff = getSideMaterialDiff(sim, mover);
      }
    } catch {
      break;
    }
  }

  const materialSacrifice =
    settledDiff !== null && beforeDiff - settledDiff >= 2;
  const matingOrTacticalSacrifice =
    lostOnReply >= 3 && lostOnReply - gainedByPlayed >= 2;

  return materialSacrifice || matingOrTacticalSacrifice ? "Brilliant" : "Best";
}

export default function PuzzlesPage() {
  const [puzzle, setPuzzle] = useState<PuzzleData | null>(null);
  const [puzzleMode, setPuzzleMode] = useState<"daily" | "next">("daily");
  const [loading, setLoading] = useState(true);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chessRef = useRef<Chess | null>(null);
  const solutionIndexRef = useRef(0);
  const lastValidMoveRef = useRef<{ from: string; to: string } | null>(null);
  const lastValidAccuracyRef = useRef<MoveAccuracy | undefined>(undefined);
  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solutionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenPuzzleIdsRef = useRef<string[]>([]);

  const [position, setPosition] = useState("");
  const [status, setStatus] = useState("Find the best move.");
  const [solutionStep, setSolutionStep] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null,
  );
  const [moveAccuracy, setMoveAccuracy] = useState<MoveAccuracy | undefined>(
    undefined,
  );
  const [hasWrongMove, setHasWrongMove] = useState(false);
  const [isWaitingOpponent, setIsWaitingOpponent] = useState(false);
  const [hintLevel, setHintLevel] = useState<HintLevel>("none");
  const [puzzleOutcome, setPuzzleOutcome] = useState<PuzzleOutcome>("playing");

  const clearTimers = useCallback(() => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }

    if (solutionTimerRef.current) {
      clearTimeout(solutionTimerRef.current);
      solutionTimerRef.current = null;
    }
  }, []);

  const startPuzzleSequence = useCallback(
    (data: PuzzleData, nextMode?: "daily" | "next") => {
      clearTimers();

      const chess = new Chess(data.fen);
      const initialLastMove = data.lastMove ?? null;
      const initialAccuracy: MoveAccuracy | undefined = initialLastMove
        ? "Blunder"
        : undefined;

      chessRef.current = chess;
      solutionIndexRef.current = 0;
      lastValidMoveRef.current = initialLastMove;
      lastValidAccuracyRef.current = initialAccuracy;

      if (!seenPuzzleIdsRef.current.includes(data.id)) {
        seenPuzzleIdsRef.current.push(data.id);
      }

      setPuzzle(data);
      if (nextMode) {
        setPuzzleMode(nextMode);
      }
      setSolutionStep(0);
      setHasWrongMove(false);
      setHintLevel("none");
      setPuzzleOutcome("playing");

      const canAnimateOpeningMove =
        Boolean(data.initialFen) &&
        Boolean(initialLastMove) &&
        data.initialFen !== data.fen;

      if (canAnimateOpeningMove && data.initialFen) {
        setPosition(data.initialFen);
        setLastMove(null);
        setMoveAccuracy(undefined);
        setIsWaitingOpponent(true);
        setStatus("Opponent is playing...");

        replyTimerRef.current = setTimeout(() => {
          setPosition(data.fen);
          setLastMove(initialLastMove);
          setMoveAccuracy(initialAccuracy);
          setIsWaitingOpponent(false);
          setStatus("Find the best move.");
          replyTimerRef.current = null;
        }, 400);
        return;
      }

      setPosition(chess.fen());
      setLastMove(initialLastMove);
      setMoveAccuracy(initialAccuracy);
      setIsWaitingOpponent(false);
      setStatus("Find the best move.");
    },
    [clearTimers],
  );

  const applyLoadedPuzzle = useCallback(
    (data: PuzzleData, mode: "daily" | "next") => {
      startPuzzleSequence(data, mode);
    },
    [startPuzzleSequence],
  );

  const fetchDailyPuzzle = useCallback(async () => {
    try {
      clearTimers();
      setLoading(true);
      setError(null);
      setPuzzle(null);

      const { data } = await axios.get<PuzzleData>("/api/puzzles/daily");
      applyLoadedPuzzle(data, "daily");
    } catch {
      setError("Couldn't load today's puzzle. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [applyLoadedPuzzle, clearTimers]);

  const handleNextPuzzle = useCallback(async () => {
    try {
      clearTimers();
      setLoadingNext(true);
      setError(null);

      const exclude = seenPuzzleIdsRef.current.slice(-20).join(",");
      const { data } = await axios.get<PuzzleData>("/api/puzzles/next", {
        params: exclude ? { exclude } : undefined,
      });

      applyLoadedPuzzle(data, "next");
    } catch {
      setError("Couldn't load another puzzle. Please try again.");
    } finally {
      setLoadingNext(false);
    }
  }, [applyLoadedPuzzle, clearTimers]);

  useEffect(() => {
    let active = true;

    async function loadDailyPuzzle() {
      try {
        const { data } = await axios.get<PuzzleData>("/api/puzzles/daily");

        if (!active) return;
        applyLoadedPuzzle(data, "daily");
      } catch {
        if (!active) return;
        setError("Couldn't load today's puzzle. Please try again.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDailyPuzzle();

    return () => {
      active = false;
      clearTimers();
    };
  }, [applyLoadedPuzzle, clearTimers]);

  const handleRetry = useCallback(() => {
    if (!puzzle || !chessRef.current) return;

    clearTimers();
    setIsWaitingOpponent(false);
    setHintLevel("none");

    if (hasWrongMove) {
      // Undo the wrong move and return to the valid puzzle position.
      setPosition(chessRef.current.fen());
      setLastMove(lastValidMoveRef.current);
      setMoveAccuracy(lastValidAccuracyRef.current);
      setHasWrongMove(false);
      setStatus("Find the best move.");
      return;
    }

    // Restart the current puzzle from the beginning, replaying the opening opponent move.
    startPuzzleSequence(puzzle);
  }, [clearTimers, hasWrongMove, puzzle, startPuzzleSequence]);

  const handleHint = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome !== "playing" ||
      isWaitingOpponent
    ) {
      return;
    }

    // If a wrong move is currently shown, revert it before displaying the hint.
    if (hasWrongMove) {
      setPosition(chessRef.current.fen());
      setLastMove(lastValidMoveRef.current);
      setMoveAccuracy(lastValidAccuracyRef.current);
      setHasWrongMove(false);
    }

    setHintLevel("piece");
    setStatus("Hint: Move the highlighted piece.");
  }, [hasWrongMove, isWaitingOpponent, puzzle, puzzleOutcome]);

  const handleRevealMove = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome !== "playing" ||
      isWaitingOpponent ||
      hintLevel !== "piece"
    ) {
      return;
    }

    setHintLevel("move");
    setStatus("Move revealed. Play it on the board.");
  }, [hintLevel, isWaitingOpponent, puzzle, puzzleOutcome]);

  const handleShowSolution = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome === "solved" ||
      puzzleOutcome === "solution" ||
      puzzleOutcome === "playing-solution"
    ) {
      return;
    }

    clearTimers();
    setIsWaitingOpponent(false);
    setHasWrongMove(false);
    setHintLevel("none");
    setPuzzleOutcome("playing-solution");
    setStatus("Playing solution...");

    const chess = chessRef.current;
    setPosition(chess.fen());
    setLastMove(lastValidMoveRef.current);
    setMoveAccuracy(lastValidAccuracyRef.current);

    const playNextSolutionMove = () => {
      const nextIndex = solutionIndexRef.current;
      const moveUci = puzzle.solution[nextIndex];

      if (!moveUci) {
        setPuzzleOutcome("solution");
        setStatus("Solution complete.");
        solutionTimerRef.current = null;
        return;
      }

      try {
        const fenBeforeMove = chess.fen();
        const from = moveUci.slice(0, 2);
        const to = moveUci.slice(2, 4);
        const promotion = moveUci[4] as PromotionPiece | undefined;
        const isPlayerTurn = nextIndex % 2 === 0;
        const accuracy: MoveAccuracy = isPlayerTurn
          ? classifyPuzzleMove(fenBeforeMove, puzzle.solution.slice(nextIndex))
          : "Best";

        chess.move({
          from,
          to,
          ...(promotion ? { promotion } : {}),
        });

        const played = { from, to };
        const isFinal = nextIndex + 1 >= puzzle.solution.length;

        lastValidMoveRef.current = played;
        lastValidAccuracyRef.current = accuracy;
        solutionIndexRef.current = nextIndex + 1;

        setPosition(chess.fen());
        setLastMove(played);
        setMoveAccuracy(accuracy);
        setSolutionStep(nextIndex + 1);

        if (isFinal) {
          setPuzzleOutcome("solution");
          setStatus("Solution complete.");
          solutionTimerRef.current = null;
          return;
        }

        solutionTimerRef.current = setTimeout(playNextSolutionMove, 650);
      } catch {
        setPuzzleOutcome("playing");
        setStatus("Unable to play the remaining solution.");
        solutionTimerRef.current = null;
      }
    };

    solutionTimerRef.current = setTimeout(playNextSolutionMove, 150);
  }, [clearTimers, puzzle, puzzleOutcome]);

  const handlePieceDrop = useCallback(
    (
      from: string,
      to: string,
      promotion: PromotionPiece = "q",
    ): boolean => {
      if (
        !puzzle ||
        !chessRef.current ||
        puzzleOutcome !== "playing" ||
        hasWrongMove ||
        isWaitingOpponent
      ) {
        return false;
      }

      const expectedMove = puzzle.solution[solutionIndexRef.current];
      if (!expectedMove) return false;

      const chess = chessRef.current;
      const hasPromotion = expectedMove.length === 5;
      const playedUci = hasPromotion ? `${from}${to}${promotion}` : `${from}${to}`;
      const isCorrect = playedUci === expectedMove;

      if (!isCorrect) {
        // Play onto a temporary board to show the wrong move + Blunder accuracy badge.
        const tempChess = new Chess(chess.fen());

        try {
          tempChess.move({
            from,
            to,
            promotion,
          });
        } catch {
          return false;
        }

        setPosition(tempChess.fen());
        setLastMove({ from, to });
        setMoveAccuracy("Blunder");
        setHasWrongMove(true);
        setHintLevel("none");
        setStatus("Incorrect move. Click Retry to try again.");
        return true;
      }

      const fenBeforeMove = chess.fen();
      const playerAccuracy = classifyPuzzleMove(
        fenBeforeMove,
        puzzle.solution.slice(solutionIndexRef.current),
      );

      try {
        chess.move({
          from,
          to,
          ...(expectedMove[4] ? { promotion: expectedMove[4] } : {}),
        });
      } catch {
        setStatus("Invalid move. Try again.");
        return false;
      }

      const playerMove = { from, to };
      const isFinalMove = solutionIndexRef.current + 1 >= puzzle.solution.length;

      lastValidMoveRef.current = playerMove;
      lastValidAccuracyRef.current = playerAccuracy;
      solutionIndexRef.current += 1;

      setPosition(chess.fen());
      setLastMove(playerMove);
      setMoveAccuracy(playerAccuracy);
      setSolutionStep(solutionIndexRef.current);
      setHintLevel("none");

      if (isFinalMove) {
        setPuzzleOutcome("solved");
        setStatus("Puzzle solved!");
        return true;
      }

      setIsWaitingOpponent(true);
      setStatus("Correct! Opponent is responding...");

      const opponentMove = puzzle.solution[solutionIndexRef.current];

      replyTimerRef.current = setTimeout(() => {
        try {
          const oppFrom = opponentMove.slice(0, 2);
          const oppTo = opponentMove.slice(2, 4);

          chess.move({
            from: oppFrom,
            to: oppTo,
            ...(opponentMove[4] ? { promotion: opponentMove[4] } : {}),
          });

          const oppPlayed = { from: oppFrom, to: oppTo };
          const oppAccuracy: MoveAccuracy = "Best";

          lastValidMoveRef.current = oppPlayed;
          lastValidAccuracyRef.current = oppAccuracy;
          solutionIndexRef.current += 1;

          setPosition(chess.fen());
          setLastMove(oppPlayed);
          setMoveAccuracy(oppAccuracy);
          setSolutionStep(solutionIndexRef.current);

          if (solutionIndexRef.current >= puzzle.solution.length) {
            setPuzzleOutcome("solved");
            setStatus("Puzzle solved!");
          } else {
            setStatus("Find the next move.");
          }
        } catch {
          setStatus("Something went wrong with this puzzle.");
        } finally {
          setIsWaitingOpponent(false);
          replyTimerRef.current = null;
        }
      }, 600);

      return true;
    },
    [hasWrongMove, isWaitingOpponent, puzzle, puzzleOutcome],
  );

  const orientation = puzzle?.fen.split(" ")[1] === "w" ? "white" : "black";
  const currentExpectedMove = puzzle?.solution[solutionStep];

  const hintSquares =
    puzzleOutcome === "playing" && currentExpectedMove && hintLevel !== "none"
      ? {
          from: currentExpectedMove.slice(0, 2),
          ...(hintLevel === "move"
            ? { to: currentExpectedMove.slice(2, 4) }
            : {}),
        }
      : null;

  const revealedArrow =
    puzzleOutcome === "playing" &&
    currentExpectedMove &&
    hintLevel === "move"
      ? currentExpectedMove
      : undefined;

  const isPlayingSolution = puzzleOutcome === "playing-solution";
  const isFinished = puzzleOutcome === "solved" || puzzleOutcome === "solution";
  const canInteractBoard =
    puzzleOutcome === "playing" &&
    !hasWrongMove &&
    !isWaitingOpponent &&
    !isPlayingSolution;

  const canRetry =
    !isWaitingOpponent &&
    !isPlayingSolution &&
    (hasWrongMove || solutionStep > 0 || isFinished);

  const canHint =
    puzzleOutcome === "playing" &&
    !isWaitingOpponent &&
    hintLevel === "none" &&
    Boolean(currentExpectedMove);

  const showRevealMove =
    puzzleOutcome === "playing" &&
    !isWaitingOpponent &&
    hintLevel === "piece" &&
    Boolean(currentExpectedMove);

  const canShowSolution =
    !isFinished && !isPlayingSolution && !isWaitingOpponent && Boolean(puzzle);

  return (
    <div className="min-h-dvh p-3 text-foreground sm:p-4 lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden lg:p-4">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 lg:min-h-0 lg:flex-1">
        {/* Compact Single-Row Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-gold/25 bg-gold/10 text-gold">
              <Puzzle size={16} />
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">
                {puzzleMode === "daily" ? "Daily Puzzle" : "Tactical Puzzle"}
              </h1>

              <span className="hidden text-xs text-muted md:inline">
                Sharpen your tactical vision with a new challenge
              </span>
            </div>
          </div>

          {puzzle && (
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs font-semibold text-gold tabular-nums">
                Rating {puzzle.rating}
              </span>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  puzzleMode === "daily"
                    ? "border-gold/25 bg-gold/10 text-gold"
                    : "border-purple/25 bg-purple/10 text-purple"
                }`}
              >
                {puzzleMode === "daily" ? "Daily Challenge" : "Practice"}
              </span>
            </div>
          )}
        </header>

        {loading ? (
          <div className="flex min-h-80 flex-1 items-center justify-center rounded-2xl border border-border bg-surface">
            <LoaderCircle className="animate-spin text-gold" size={32} />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center">
            <p className="text-red-400">{error}</p>

            <button
              type="button"
              onClick={puzzle ? handleNextPuzzle : fetchDailyPuzzle}
              className="mt-4 cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Try again
            </button>
          </div>
        ) : puzzle ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-1 lg:items-stretch xl:grid-cols-[minmax(0,1fr)_410px]">
            {/* Left: Interactive Chessboard */}
            <div className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-3.5 sm:p-4 lg:h-full lg:min-h-0 lg:justify-between">
              <div className="mb-2.5 flex shrink-0 items-center justify-between gap-3">
                <span className="rounded-md border border-border bg-background px-3 py-1 text-xs font-semibold text-foreground">
                  {orientation === "white" ? "White to move" : "Black to move"}
                </span>

                <span className="font-mono text-xs text-muted tabular-nums">
                  {Math.min(
                    Math.ceil(solutionStep / 2),
                    Math.ceil(puzzle.solution.length / 2),
                  )}
                  /{Math.ceil(puzzle.solution.length / 2)} moves
                </span>
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center">
                <div className="w-full max-w-156 lg:max-w-[min(39rem,max(18rem,calc(100dvh-13.5rem)))]">
                  <ChessBoard
                    key={puzzle.id}
                    position={position}
                    bestMove={revealedArrow}
                    moveAccuracy={moveAccuracy}
                    lastMove={lastMove}
                    hintSquares={hintSquares}
                    boardOrientation={orientation}
                    isDraggable={canInteractBoard}
                    onPieceDrop={handlePieceDrop}
                    showAccuracy={Boolean(moveAccuracy)}
                    className="max-w-full"
                  />
                </div>
              </div>
            </div>

            {/* Right: Bounded Status, Controls & Puzzle Information */}
            <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface lg:h-full">
              {/* Puzzle Status & Action Controls */}
              <div className="shrink-0 border-b border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5">
                  <p
                    className={`text-sm font-medium ${
                      puzzleOutcome === "solved"
                        ? "text-green"
                        : hasWrongMove || status.startsWith("Incorrect")
                          ? "text-red-400"
                          : hintLevel === "piece"
                            ? "text-purple"
                            : hintLevel === "move" ||
                                puzzleOutcome === "solution" ||
                                isPlayingSolution
                              ? "text-gold"
                              : "text-foreground"
                    }`}
                  >
                    {status}
                  </p>

                  <span className="font-mono text-xs text-muted tabular-nums">
                    {Math.min(
                      Math.ceil(solutionStep / 2),
                      Math.ceil(puzzle.solution.length / 2),
                    )}
                    /{Math.ceil(puzzle.solution.length / 2)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    disabled={!canRetry}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                      hasWrongMove
                        ? "border-gold/55 bg-gold/15 text-gold hover:bg-gold/25"
                        : "border-border bg-surface-elevated text-cream hover:border-purple/40 hover:text-foreground"
                    }`}
                  >
                    <RotateCcw size={14} />
                    {hasWrongMove
                      ? "Retry Move"
                      : isFinished
                        ? "Retry Puzzle"
                        : "Retry"}
                  </button>

                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={!canHint}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-purple transition-all hover:border-purple/45 hover:bg-purple/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Lightbulb size={14} />
                    Hint
                  </button>

                  {showRevealMove && (
                    <button
                      type="button"
                      onClick={handleRevealMove}
                      className="col-span-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-gold/45 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold transition-all hover:bg-gold/25"
                    >
                      <Eye size={14} />
                      Reveal Move
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleShowSolution}
                    disabled={!canShowSolution}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-cream transition-all hover:border-gold/40 hover:text-gold disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play size={14} />
                    {isPlayingSolution ? "Playing..." : "Solution"}
                  </button>

                  <button
                    type="button"
                    onClick={handleNextPuzzle}
                    disabled={loadingNext}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loadingNext ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <ArrowRight size={14} />
                    )}
                    {loadingNext ? "Loading..." : "Next Puzzle"}
                  </button>
                </div>
              </div>

              {/* Scrollable Puzzle Details */}
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background/55 p-3.5">
                  <div>
                    <p className="text-[11px] font-medium text-muted">
                      Puzzle Rating
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-gold tabular-nums">
                      {puzzle.rating}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-muted">
                      Solved Attempts
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                      {puzzle.plays.toLocaleString()}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                      ID: {puzzle.id}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-background/55 p-3.5">
                  <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
                    Themes
                  </h2>

                  <div className="flex flex-wrap gap-1.5">
                    {puzzle.themes.map((theme) => (
                      <span
                        key={theme}
                        className="rounded-full border border-purple/25 bg-purple/10 px-2.5 py-1 text-xs font-medium text-purple"
                      >
                        {theme.replace(/([A-Z])/g, " $1")}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          </div>
        ) : null}
      </div>
    </div>
  );
}
