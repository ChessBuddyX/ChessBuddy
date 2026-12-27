"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";

import Engine from "@/app/stockfish/engine";
import {
  classifyMove,
  type Classification,
} from "@/app/hooks/chess/useMoveClassification";
import type { ExplorerMove } from "@/types/opening-explorer";

export interface AnalyzedPopularMove {
  uci: string;
  san: string;
  games: number;
  popularityPct: number;
  whitePct: number;
  drawPct: number;
  blackPct: number;
  averageRating: number;
  openingName: string | null;
  evalAfter: number; // White perspective, in pawns
  mateAfter: number | null;
  evalLoss: number; // Mover's loss vs best move, in pawns
  classification: Classification;
  punishmentSan: string[];
  punishmentUci: string[];
  afterFen: string;
}

interface SingleEvalResult {
  evalCpWhite: number;
  mateWhite: number | null;
  bestMoveUci: string;
  pv: string;
  topMoves: {
    uci: string;
    score: number;
    mate: number | null;
    pv: string[];
  }[];
}

export function uciLineToSan(fen: string, uciMoves: string[]): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];

  for (const uci of uciMoves) {
    if (!uci || uci.length < 4) break;
    try {
      const mv = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4].toLowerCase() } : {}),
      });
      if (!mv) break;
      sans.push(mv.san);
    } catch {
      break;
    }
  }

  return sans;
}

function evaluateFenOnce(
  engine: Engine,
  fen: string,
  targetDepth: number,
  signal: AbortSignal,
): Promise<SingleEvalResult> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Aborted"));
      return;
    }

    const turn = fen.split(" ")[1] === "b" ? "b" : "w";
    const multiplier = turn === "w" ? 1 : -1;

    let latestDepth = 0;
    const lineMap = new Map<
      number,
      { uci: string; score: number; mate: number | null; pv: string[] }
    >();
    let bestEvalCpWhite = 0;
    let bestMateWhite: number | null = null;
    let bestPv = "";
    let bestMoveUci = "";

    const cleanup = () => {
      unsubscribe();
      signal.removeEventListener("abort", onAbort);
    };

    const onAbort = () => {
      engine.stop();
      cleanup();
      reject(new Error("Aborted"));
    };

    signal.addEventListener("abort", onAbort);

    const unsubscribe = engine.onMessage((msg) => {
      if (signal.aborted) return;

      if (msg.depth && msg.pv && msg.multipv) {
        if (msg.depth > latestDepth) {
          latestDepth = msg.depth;
          lineMap.clear();
        }

        if (msg.depth === latestDepth) {
          const scoreCpWhite =
            msg.positionEvaluation !== undefined
              ? multiplier * Number(msg.positionEvaluation)
              : 0;
          const mateWhite =
            msg.possibleMate !== undefined
              ? multiplier * Number(msg.possibleMate)
              : null;
          const pvMoves = msg.pv.trim().split(/\s+/);

          lineMap.set(msg.multipv, {
            uci: pvMoves[0] ?? "",
            score: scoreCpWhite,
            mate: mateWhite,
            pv: pvMoves,
          });

          if (msg.multipv === 1) {
            bestEvalCpWhite = scoreCpWhite;
            bestMateWhite = mateWhite;
            bestPv = msg.pv;
            bestMoveUci = pvMoves[0] ?? "";
          }
        }
      }

      if (msg.bestMove) {
        cleanup();
        const topMoves = Array.from(lineMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([, val]) => val);

        resolve({
          evalCpWhite: bestEvalCpWhite,
          mateWhite: bestMateWhite,
          bestMoveUci: bestMoveUci || msg.bestMove,
          pv: bestPv,
          topMoves,
        });
      }
    });

    engine.evaluatePosition(fen, targetDepth);
  });
}

export function useOpeningMistakeAnalysis() {
  const engineRef = useRef<Engine | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [scannedFen, setScannedFen] = useState<string | null>(null);
  const [baseBestMoveSan, setBaseBestMoveSan] = useState<string | null>(null);
  const [baseBestMoveUci, setBaseBestMoveUci] = useState<string | null>(null);
  const [baseEval, setBaseEval] = useState<number>(0);
  const [results, setResults] = useState<AnalyzedPopularMove[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cancelScan = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setScanning(false);
  }, []);

  const resetScan = useCallback(() => {
    cancelScan();
    setScannedFen(null);
    setResults([]);
    setError(null);
    setProgress({ done: 0, total: 0 });
    setBaseBestMoveSan(null);
    setBaseBestMoveUci(null);
    setBaseEval(0);
  }, [cancelScan]);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      if (engineRef.current) {
        engineRef.current.terminate();
        engineRef.current = null;
      }
    };
  }, []);

  const runScan = useCallback(
    async (baseFen: string, popularMoves: ExplorerMove[]) => {
      const targetMoves = popularMoves.slice(0, 10);
      if (!targetMoves.length) return;

      cancelScan();

      const controller = new AbortController();
      abortRef.current = controller;

      if (!engineRef.current) {
        engineRef.current = new Engine();
      }
      const engine = engineRef.current;

      setScanning(true);
      setError(null);
      setResults([]);
      setProgress({ done: 0, total: targetMoves.length });

      try {
        const baseResult = await evaluateFenOnce(
          engine,
          baseFen,
          12,
          controller.signal,
        );

        if (controller.signal.aborted) return;

        const baseBestSans = uciLineToSan(baseFen, [baseResult.bestMoveUci]);
        setScannedFen(baseFen);
        setBaseBestMoveUci(baseResult.bestMoveUci);
        setBaseBestMoveSan(baseBestSans[0] ?? baseResult.bestMoveUci);
        setBaseEval(baseResult.evalCpWhite / 100);

        const moverColor: "w" | "b" =
          baseFen.split(" ")[1] === "b" ? "b" : "w";
        const moverSign = moverColor === "w" ? 1 : -1;
        const totalGamesAll = targetMoves.reduce(
          (sum, m) => sum + m.white + m.draws + m.black,
          0,
        );

        const analyzed: AnalyzedPopularMove[] = [];

        for (let i = 0; i < targetMoves.length; i++) {
          if (controller.signal.aborted) return;

          const mv = targetMoves[i];
          const games = mv.white + mv.draws + mv.black;
          const chess = new Chess(baseFen);

          try {
            chess.move({
              from: mv.uci.slice(0, 2),
              to: mv.uci.slice(2, 4),
              ...(mv.uci[4] ? { promotion: mv.uci[4].toLowerCase() } : {}),
            });
          } catch {
            setProgress({ done: i + 1, total: targetMoves.length });
            continue;
          }

          const afterFen = chess.fen();
          const afterRes = await evaluateFenOnce(
            engine,
            afterFen,
            11,
            controller.signal,
          );

          if (controller.signal.aborted) return;

          const rawLossCp =
            moverSign * (baseResult.evalCpWhite - afterRes.evalCpWhite);
          const evalLoss = Math.max(0, rawLossCp / 100);

          const classification =
            classifyMove({
              fen: baseFen,
              playedMove: mv.uci,
              color: moverColor,
              moves: baseResult.topMoves,
              beforeEvaluation: baseResult.evalCpWhite,
              afterEvaluation: afterRes.evalCpWhite,
              afterMate: afterRes.mateWhite,
              scorePerspective: "white",
            }) ?? "good";

          const punishmentUci = afterRes.pv
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 5);
          const punishmentSan = uciLineToSan(afterFen, punishmentUci);

          analyzed.push({
            uci: mv.uci,
            san: mv.san,
            games,
            popularityPct: totalGamesAll ? (games / totalGamesAll) * 100 : 0,
            whitePct: games ? (mv.white / games) * 100 : 0,
            drawPct: games ? (mv.draws / games) * 100 : 0,
            blackPct: games ? (mv.black / games) * 100 : 0,
            averageRating: mv.averageRating,
            openingName: mv.opening?.name ?? null,
            evalAfter: afterRes.evalCpWhite / 100,
            mateAfter: afterRes.mateWhite,
            evalLoss,
            classification,
            punishmentSan,
            punishmentUci,
            afterFen,
          });

          setResults([...analyzed]);
          setProgress({ done: i + 1, total: targetMoves.length });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Stockfish scan was interrupted.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setScanning(false);
        }
      }
    },
    [cancelScan],
  );

  return {
    scanning,
    progress,
    scannedFen,
    baseBestMoveSan,
    baseBestMoveUci,
    baseEval,
    results,
    error,
    runScan,
    cancelScan,
    resetScan,
  };
}
