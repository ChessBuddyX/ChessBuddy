
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import Engine from "../../stockfish/engine";

import {
  EngineAnalysisState,
  EngineLine,
  UseChessEngineProps,
} from "@/types/engine";

export default function useChessEngine({
  fen,
  turn,
  enabled = true,
}: UseChessEngineProps) {
  const engine = useMemo(() => new Engine(), []);

  const [analysis, setAnalysis] =
    useState<EngineAnalysisState | null>(null);

  const [completedFen, setCompletedFen] = useState<string | null>(null);

  const topMovesDepth = useRef(0);

  useEffect(() => {
    const handlePageHide = () => engine.terminate();

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [engine]);

  useEffect(() => {
    if (!enabled) {
      topMovesDepth.current = 0;
      engine.stop();
      return;
    }

    topMovesDepth.current = 0;

    const unsubscribe = engine.onMessage(
      ({
        positionEvaluation,
        possibleMate,
        pv,
        depth,
        multipv,
        bestMove,
      }) => {
        // The current search has finished.
        if (bestMove) {
          setCompletedFen(fen);
          return;
        }

        if (!depth || depth < 1 || !pv || !multipv) return;

        const multiplier = turn === "w" ? 1 : -1;

        // This value is in pawns, not centipawns.
        const evaluation =
          multiplier * (Number(positionEvaluation ?? 0) / 100);

        const mate =
          possibleMate !== undefined
            ? multiplier * Number(possibleMate)
            : null;

        const candidate: EngineLine = {
          multipv,
          move: pv.split(/\s+/)[0],
          pv,
          evaluation,
          mate,
        };

        if (depth < topMovesDepth.current) return;

        if (depth > topMovesDepth.current) {
          topMovesDepth.current = depth;
        }

        setAnalysis((previous) => {
          const current =
            previous?.fen === fen ? previous : null;

          const lines = current?.topMoves ?? [];

          // Keep secondary ranks populated across depth transitions without duplicate moves.
          const topMoves = [
            ...lines.filter(
              (line) =>
                line.multipv !== multipv && line.move !== candidate.move,
            ),
            candidate,
          ].sort((a, b) => a.multipv - b.multipv);

          return {
            fen,
            positionEvaluation:
              multipv === 1
                ? evaluation
                : current?.positionEvaluation ?? 0,
            depth: Math.max(current?.depth ?? 0, depth),
            bestLine:
              multipv === 1
                ? pv
                : current?.bestLine ?? "",
            possibleMate:
              multipv === 1
                ? mate !== null
                  ? String(mate)
                  : ""
                : current?.possibleMate ?? "",
            topMoves,
          };
        });
      },
    );

    engine.evaluatePosition(fen, 24);

    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [fen, turn, enabled, engine]);

  const currentAnalysis =
    analysis?.fen === fen ? analysis : null;

  const isComplete =
    enabled && completedFen === fen && currentAnalysis !== null;

  const isAnalyzing = enabled && completedFen !== fen;

  return {
    positionEvaluation:
      currentAnalysis?.positionEvaluation ?? 0,

    depth: currentAnalysis?.depth ?? 0,

    bestLine:
      currentAnalysis?.bestLine ?? "",

    possibleMate:
      currentAnalysis?.possibleMate ?? "",

    topMoves:
      currentAnalysis?.topMoves ?? [],

    isAnalyzing,
    isComplete,
  };
}
