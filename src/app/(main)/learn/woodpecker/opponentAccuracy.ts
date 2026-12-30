import { Chess, type Square } from "chess.js";
import { useEffect, useState } from "react";
import type { MoveAccuracy } from "@/app/components/chess/ChessBoard";
import Engine from "@/app/stockfish/engine";
import { analyzePosition } from "@/backend/lib/game-review/engine/engineHelpers";
import type { initialPosition } from "@/lib/woodpecker";

type Position = ReturnType<typeof initialPosition>;

// Use the first depth at which Analysis publishes a grade. One worker handles
// both sides of the move, and repeated cycles reuse the completed grades.
const depth = 10;

export function createOpponentAnalysis() {
  let engine: Engine | undefined;
  const grades = new Map<string, MoveAccuracy>();

  return {
    async grade(before: string, after: string, move: { from: string; to: string }, signal: AbortSignal) {
      const key = before + "|" + after;
      const cached = grades.get(key);
      if (cached) return cached;

      // Match the actual resulting position to disambiguate promotions.
      const board = new Chess(before);
      const fen = new Chess(after).fen();
      const played = board.moves({ square: move.from as Square, verbose: true })
        .find(candidate => candidate.to === move.to && candidate.after === fen);
      if (!played) return;

      const worker = engine ??= new Engine();
      const [root, { classifyMove, ACCURACY_LABELS }] = await Promise.all([
        analyzePosition(worker, before, depth, 5),
        import("@/app/hooks/chess/useMoveClassification"),
      ]);
      signal.throwIfAborted();
      const reply = await analyzePosition(worker, after, depth, 1);
      signal.throwIfAborted();
      const grade = classifyMove({
        fen: before, playedMove: played.lan, color: played.color,
        moves: root.candidates, scorePerspective: "mover",
        beforeEvaluation: root.best.score, beforeMate: root.best.mate,
        // Stockfish now evaluates from the solver's side.
        afterEvaluation: -reply.best.score, afterMate: reply.best.mate === null ? null : -reply.best.mate,
      });
      if (!grade) return;
      const label = ACCURACY_LABELS[grade];
      grades.set(key, label);
      return label;
    },
    stop() { engine?.stop(); },
    close() { engine?.terminate(); engine = undefined; },
  };
}

export type OpponentAnalysis = ReturnType<typeof createOpponentAnalysis>;

export function useOpponentAccuracy(analysis: OpponentAnalysis, position: Position, paused: boolean) {
  const { beforeOpponent, fen, lastMove } = position;
  const [result, setResult] = useState<{ fen: string; grade: MoveAccuracy }>();

  useEffect(() => {
    if (paused || !beforeOpponent || !lastMove) return;
    const controller = new AbortController();
    analysis.grade(beforeOpponent, fen, lastMove, controller.signal).then(grade => {
      if (!controller.signal.aborted && grade) setResult({ fen, grade });
    }).catch(() => {
      // A failed engine must never block play or substitute a guessed grade.
      if (!controller.signal.aborted) analysis.close();
    });
    return () => {
      controller.abort();
      analysis.stop();
    };
  }, [analysis, beforeOpponent, fen, lastMove, paused]);

  return beforeOpponent && result?.fen === fen ? result.grade : undefined;
}
