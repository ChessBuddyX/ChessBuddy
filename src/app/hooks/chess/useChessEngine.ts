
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
}: UseChessEngineProps) {
  const engine = useMemo(() => new Engine(), []);

  const [analysis, setAnalysis] =
    useState<EngineAnalysisState | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const topMovesDepth = useRef(0);

  useEffect(() => {
    const handlePageHide = () => engine.terminate();

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [engine]);

  useEffect(() => {
    topMovesDepth.current = 0;
    setIsAnalyzing(true);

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
          setIsAnalyzing(false);
          return;
        }

        if (!depth || depth < 10 || !pv || !multipv) return;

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

        const isNewDepth = depth > topMovesDepth.current;

        if (isNewDepth) {
          topMovesDepth.current = depth;
        }

        setAnalysis((previous) => {
          const current =
            previous?.fen === fen ? previous : null;

          const lines = isNewDepth
            ? []
            : current?.topMoves ?? [];

          const topMoves = [
            ...lines.filter(
              (line) => line.multipv !== multipv,
            ),
            candidate,
          ].sort(
            (a, b) => a.multipv - b.multipv,
          );

          return {
            fen,
            positionEvaluation:
              multipv === 1
                ? evaluation
                : current?.positionEvaluation ?? 0,
            depth,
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
  }, [fen, turn, engine]);

  const currentAnalysis =
    analysis?.fen === fen ? analysis : null;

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
    isComplete: !isAnalyzing && currentAnalysis !== null,
  };
}
