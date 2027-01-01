import { Chess, type Square } from "chess.js";
import { useEffect, useState } from "react";
import type { MoveAccuracy } from "@/app/components/chess/ChessBoard";
import Engine from "@/app/stockfish/engine";
import { analyzePlayedMove } from "@/app/components/learn/analyzePlayedMove";
import type { initialPosition } from "@/lib/woodpecker";

type Position = ReturnType<typeof initialPosition>;

// One worker handles both sides of the move, and repeated cycles reuse the completed grades.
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

      const { grade } = await analyzePlayedMove(engine ??= new Engine(), played, signal);
      if (!grade) return;
      grades.set(key, grade);
      return grade;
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
