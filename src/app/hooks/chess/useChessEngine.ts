"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Engine from "../../stockfish/engine";

interface UseChessEngineProps {
  fen: string;
  turn: "w" | "b";
}

export interface EngineLine {
  multipv: number;
  move: string;
  pv: string;
  evaluation: number;
  mate?: number | null;
}

interface EngineAnalysisState {
  fen: string;
  positionEvaluation: number;
  depth: number;
  bestLine: string;
  possibleMate: string;
  topMoves: EngineLine[];
}

export default function useChessEngine({ fen, turn }: UseChessEngineProps) {
  const engine = useMemo(() => new Engine(), []);

  const [analysis, setAnalysis] = useState<EngineAnalysisState | null>(null);

  // Tracks the depth shared by the currently displayed candidate lines
  const topMovesDepth = useRef(0);

  // Terminate engine when the page is closed
  useEffect(() => {
    const handlePageHide = () => engine.terminate();

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [engine]);

  // Analyze the current position
  useEffect(() => {
    topMovesDepth.current = 0;

    const unsubscribe = engine.onMessage(
      ({ positionEvaluation, possibleMate, pv, depth, multipv }) => {
        if (!depth || depth < 10 || !pv || !multipv) return;

        const multiplier = turn === "w" ? 1 : -1;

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

        // Ignore results from older depths
        if (depth < topMovesDepth.current) return;

        const isNewDepth = depth > topMovesDepth.current;
        if (isNewDepth) topMovesDepth.current = depth;

        setAnalysis((previous) => {
          const current = previous?.fen === fen ? previous : null;
          const lines = isNewDepth ? [] : current?.topMoves ?? [];
          const topMoves = [
            ...lines.filter((line) => line.multipv !== multipv),
            candidate,
          ].sort((a, b) => a.multipv - b.multipv);

          return {
            fen,
            positionEvaluation:
              multipv === 1
                ? evaluation
                : current?.positionEvaluation ?? 0,
            depth,
            bestLine: multipv === 1 ? pv : current?.bestLine ?? "",
            possibleMate:
              multipv === 1
                ? mate !== null
                  ? String(mate)
                  : ""
                : current?.possibleMate ?? "",
            topMoves,
          };
        });
      }
    );

    // console.log("ANALYZING FEN:", fen);
    engine.evaluatePosition(fen, 20);

    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [fen, turn, engine]);

  const currentAnalysis = analysis?.fen === fen ? analysis : null;

  return {
    positionEvaluation: currentAnalysis?.positionEvaluation ?? 0,
    depth: currentAnalysis?.depth ?? 0,
    bestLine: currentAnalysis?.bestLine ?? "",
    possibleMate: currentAnalysis?.possibleMate ?? "",
    topMoves: currentAnalysis?.topMoves ?? [],
  };
}