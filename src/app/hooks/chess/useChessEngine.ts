"use client";

import { Chess } from "chess.js";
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

  const [completedFen, setCompletedFen] = useState<string | null>(null);

  const topMovesDepth = useRef(0);
  const fallbackRef = useRef<EngineAnalysisState | null>(null);

  useEffect(() => {
    const handlePageHide = () => engine.terminate();

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [engine]);

  useEffect(() => {
    topMovesDepth.current = 0;
    fallbackRef.current = null;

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

          setAnalysis((previous) => {
            if (previous?.fen === fen) {
              return previous;
            }

            if (fallbackRef.current?.fen === fen) {
              return fallbackRef.current;
            }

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

        if (depth < topMovesDepth.current) return;

        const isNewDepth = depth > topMovesDepth.current;

        if (isNewDepth) {
          topMovesDepth.current = depth;
        }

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
        fallbackRef.current = buildNextState(fallbackRef.current);

        // Publish immediately at depth >= 10, or earlier as soon as a forced mate is detected.
        const hasMate =
          possibleMate !== undefined ||
          fallbackRef.current.topMoves.some((line) => line.mate !== null);

        if (depth >= 10 || hasMate) {
          setAnalysis((previous) => buildNextState(previous));
        }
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

  const isAnalyzing = completedFen !== fen;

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
