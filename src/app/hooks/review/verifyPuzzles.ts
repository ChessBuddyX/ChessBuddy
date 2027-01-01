import Engine from "@/app/stockfish/engine";
import { api } from "@/app/apiClient";
import { shareRequest } from "@/app/clientRequests";
import type { GameReviewDetails } from "./useGameReview";
import type { ReviewPosition } from "@/types/game-review";
import { missedPuzzleNodes } from "@/backend/lib/game-review/reportAccess";
import { analyzePosition, getComparableScore } from "@/backend/lib/game-review/engine/engineHelpers";
import type { EnginePosition } from "@/backend/lib/game-review/types";
import { assessCombination, MAX_DECISIONS } from "@/backend/lib/training/combination";
import type { GameReviewMove, PuzzleComparison } from "@/types/game-review";

function comparison({ best, candidates }: EnginePosition): PuzzleComparison {
  const other = candidates.find((candidate) => candidate.uci !== best.uci);
  return {
    move: best.uci,
    score: getComparableScore(best.score, best.mate),
    alternative: other?.uci,
    second: other && getComparableScore(other.score, other.mate),
  };
}

// Older saved games and study-only reviews have no cached comparisons.
// Search just the missed positions when the player picks a side or refreshes.
export function refreshPractice(gameId: string, playerColor: string) {
  return shareRequest(["practice", gameId, playerColor], () => generatePractice(gameId, playerColor));
}

async function generatePractice(gameId: string, playerColor: string) {
  let verification;
  if (playerColor === "white" || playerColor === "black") {
    const { data } = await api.get<{ review: (GameReviewDetails & { positions: ReviewPosition[] }) | null }>(
      "/api/games/" + gameId + "/review?view=details",
    );
    if (!data.review) throw new Error("A new review is required.");
    // Verification appends puzzle checks. Other views may share the same GET.
    const review = { ...data.review, moves: structuredClone(data.review.moves) };
    const player = review[playerColor];
    const missed = player.puzzleNodeIds ?? missedPuzzleNodes(player.analysis?.tacticalPlay.events ?? []);
    const before = review.moves.map((m) => m.puzzleChecks?.length ?? 0);
    await verifyPuzzles(review.moves, review.positions.map((p) => p.fen),
      missed, playerColor, review.depth, new AbortController().signal);
    const entries = review.moves.flatMap(({ ply, nodeId, puzzleChecks }, i) =>
      puzzleChecks && puzzleChecks.length > before[i] ? [{ ply, nodeId, checks: puzzleChecks }] : []);
    verification = { signature: review.mainlineSignature, depth: review.depth, entries };
  }
  return api.post("/api/puzzles/mistakes/generate", { gameId, playerColor, verification });
}

// Reuse the original MultiPV search at the root. Only the solver's later
// turns in the principal variation need extra Stockfish comparisons.
export async function verifyPuzzles(
  moves: GameReviewMove[], fens: string[], missedIds: string[],
  side: "white" | "black", depth: number, signal: AbortSignal, positions?: EnginePosition[],
) {
  const misses = new Set(missedIds);
  const candidates = moves.filter((m) =>
    fens[m.ply - 1]?.split(" ")[1] === side[0] &&
    (misses.has(m.nodeId) || m.classification === "mistake" || m.classification === "blunder"));
  let engine: Engine | undefined;
  const stop = () => engine?.terminate();
  signal.addEventListener("abort", stop, { once: true });
  try {
    for (const move of candidates) {
      const fen = fens[move.ply - 1];
      const checks = move.puzzleChecks ??= [];
      while (checks.length < MAX_DECISIONS) {
        signal.throwIfAborted();
        const result = assessCombination(fen, move);
        if (!result || !("nextFen" in result)) break;
        const root = checks.length === 0;
        const prior = root ? positions?.[move.ply - 1] : undefined;
        const analysis = prior ?? await analyzePosition(
          engine ??= new Engine(), result.nextFen, root ? depth : depth === 24 ? 16 : 14, 2,
        );
        checks.push(comparison(analysis));
      }
    }
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
