"use client";

import { Chess } from "chess.js";
import { useEffect, useRef, useState } from "react";

import Engine from "../../stockfish/engine";

import {
  EngineAnalysisState,
  EngineLine,
  UseChessEngineProps,
} from "@/types/engine";

export default function useChessEngine({
  fen,
  turn,
  multiPV = 5,
  enabled = true,
  maxDepth = 24,
}: UseChessEngineProps) {
  const worker = useRef<Engine | null>(null);

  const [analysis, setAnalysis] =
    useState<EngineAnalysisState | null>(null);

  const [completedSearch, setCompletedSearch] = useState<string | null>(null);
  const search = `${fen}:${multiPV}:${maxDepth}`;

  useEffect(() => {
    if (!enabled) return;
    const engine = new Engine();
    worker.current = engine;
    return () => {
      worker.current = null;
      engine.terminate();
    };
  }, [enabled]);

  useEffect(() => {
    const engine = worker.current;
    if (!enabled || !engine) return;
    let buffered: EngineAnalysisState | null = null;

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
          setCompletedSearch(search);

          setAnalysis((previous) => {
            if (buffered) return buffered;

            // Terminal position (e.g. immediate checkmate / stalemate) where Stockfish emits bestmove (none) without PV lines.
            try {
              const chess = new Chess(fen);
              if (chess.isGameOver()) {
                return {
                  fen,
                  positionEvaluation: chess.isCheckmate()
                    ? turn === "w"
                      ? -100
                      : 100
                    : 0,
                  depth: 1,
                  bestLine: "",
                  possibleMate: "",
                  topMoves: [],
                };
              }
            } catch {
              // Ignore invalid FENs.
            }

            return previous;
          });
          return;
        }

        if (!depth || depth < 1 || !pv || !multipv) return;

        const multiplier = turn === "w" ? 1 : -1;

        const mate =
          possibleMate !== undefined
            ? multiplier * Number(possibleMate)
            : null;

        // Provide a strong signed evaluation fallback when Stockfish reports a mate score without cp.
        const rawEvaluation =
          positionEvaluation !== undefined
            ? multiplier * (Number(positionEvaluation) / 100)
            : mate !== null
              ? mate > 0
                ? 100
                : -100
              : 0;

        const candidate: EngineLine = {
          multipv,
          move: pv.split(/\s+/)[0],
          pv,
          evaluation: rawEvaluation,
          mate,
        };

        if (buffered && depth < buffered.depth) return;
        const isNewDepth = depth !== buffered?.depth;

        const buildNextState = (
          current: EngineAnalysisState | null,
        ): EngineAnalysisState => {
          const base = current?.fen === fen ? current : null;
          const lines = isNewDepth ? [] : base?.topMoves ?? [];

          const topMoves = [
            ...lines.filter((line) => line.multipv !== multipv),
            candidate,
          ].sort((a, b) => a.multipv - b.multipv);

          return {
            fen,
            positionEvaluation:
              multipv === 1
                ? rawEvaluation
                : base?.positionEvaluation ?? 0,
            depth,
            bestLine:
              multipv === 1 ? pv : base?.bestLine ?? "",
            possibleMate:
              multipv === 1
                ? mate !== null
                  ? String(mate)
                  : ""
                : base?.possibleMate ?? "",
            topMoves,
          };
        };

        // Always keep the shallow depth buffered in case search finishes early on a forced mate.
        buffered = buildNextState(buffered);

        // Publish immediately at depth >= 10, or earlier as soon as a forced mate is detected.
        const hasMate =
          possibleMate !== undefined ||
          buffered.topMoves.some((line) => line.mate !== null);

        if (depth >= 10 || hasMate) {
          setCompletedSearch(null);
          setAnalysis(buffered);
        }
      },
    );

    engine.evaluatePosition(fen, maxDepth, multiPV);

    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [fen, turn, enabled, multiPV, maxDepth, search]);

  const currentAnalysis =
    enabled && analysis?.fen === fen ? analysis : null;

  const isAnalyzing = enabled && completedSearch !== search;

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
