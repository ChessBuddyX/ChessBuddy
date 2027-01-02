import { useEffect, useRef, useState } from "react";
import Engine from "@/app/stockfish/engine";
import { analyzePosition, getComparableScore } from "@/backend/lib/game-review/engine/engineHelpers";
import type { CandidateMove } from "@/app/hooks/chess/useMoveClassification";

export function useCoachAnalysis(fen: string | undefined, depth: number, count: number) {
  const cache = useRef(new Map<string, CandidateMove[]>());
  const [result, setResult] = useState<{ key: string; moves: CandidateMove[] | null }>();
  const [attempt, setAttempt] = useState(0);
  const key = [fen, depth, count, attempt].join("|");

  useEffect(() => {
    if (!fen) return;
    let engine: Engine | undefined;
    let stopped = false;
    function stop() {
      stopped = true;
      engine?.terminate();
      engine = undefined;
    }
    const timeout = window.setTimeout(() => {
      stop();
      setResult({ key, moves: null });
    }, 20000);

    // Skip intermediate positions when quickly stepping through a PGN.
    const start = window.setTimeout(async () => {
      try {
        const previous = cache.current.get(key);
        if (previous) {
          setResult({ key, moves: previous });
          return;
        }
        engine = new Engine();
        const { candidates } = await analyzePosition(engine, fen, depth, count);
        if (stopped) return;
        const moves = candidates.sort((a, b) =>
          getComparableScore(b.score, b.mate) - getComparableScore(a.score, a.mate));
        if (cache.current.size >= 32) cache.current.delete(cache.current.keys().next().value!);
        cache.current.set(key, moves);
        setResult({ key, moves });
      } catch {
        if (!stopped) setResult({ key, moves: null });
      } finally {
        window.clearTimeout(timeout);
        stop();
      }
    }, 120);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timeout);
      stop();
    };
  }, [fen, depth, count, key]);

  return { depth, moves: result?.key === key ? result.moves : undefined, retry: () => setAttempt(n => n + 1) };
}
