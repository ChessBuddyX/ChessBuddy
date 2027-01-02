import { Chess, type Move } from "chess.js";
import type Engine from "@/app/stockfish/engine";
import type { EnginePosition } from "@/backend/lib/game-review/types";
import { calculateMoveAccuracy } from "@/backend/lib/game-review/engine/accuracy";
import { analyzePosition, findPlayedCandidate, getTerminalPosition } from "@/backend/lib/game-review/engine/engineHelpers";

// Match the first depth at which Analysis publishes a move classification.
const depth = 10;

export async function analyzePlayedMove(engine: Engine, played: Move, signal: AbortSignal, start?: EnginePosition) {
  const [root, { classifyMove, ACCURACY_LABELS }] = await Promise.all([
    start ?? analyzePosition(engine, played.before, depth, 5),
    import("@/app/hooks/chess/useMoveClassification"),
  ]);
  signal.throwIfAborted();
  const terminal = getTerminalPosition(played.after, played.lan);
  const reply = terminal ?? await analyzePosition(engine, played.after, depth, 1);
  signal.throwIfAborted();

  // The reply is evaluated from the opponent's side. Game Review scores the
  // played move from the original search when available, except at game end.
  const score = -reply.best.score;
  const mate = reply.best.mate === null ? null : -reply.best.mate;
  const candidate = findPlayedCandidate(root.candidates, played.lan);
  const evaluation = candidate && !terminal ? candidate : { score, mate };
  const classification = classifyMove({
    fen: played.before, playedMove: played.lan, color: played.color,
    moves: root.candidates, scorePerspective: "mover",
    beforeEvaluation: root.best.score, beforeMate: root.best.mate,
    afterEvaluation: score, afterMate: mate,
  });
  return {
    grade: classification && ACCURACY_LABELS[classification],
    accuracy: calculateMoveAccuracy(root.best.score, root.best.mate, evaluation.score, evaluation.mate),
    mate: evaluation.mate,
    best: root.best,
    reply: terminal ? null : reply.best,
  };
}

export type PlayedMoveAnalysis = Awaited<ReturnType<typeof analyzePlayedMove>>;

// Use one search of the starting position so every comparison has the same
// baseline. Stockfish accepts one search at a time. Publish the attempt first.
export async function analyzeLessonMoves(
  engine: Engine, played: Move, solution: string, signal: AbortSignal,
  report: (uci: string, result: PlayedMoveAnalysis | null) => void,
) {
  const root = await analyzePosition(engine, played.before, depth, 5);
  for (const uci of new Set([played.lan, solution, root.best.uci])) {
    signal.throwIfAborted();
    const move = uci === played.lan ? played : new Chess(played.before).move(uci);
    const result = await analyzePlayedMove(engine, move, signal, root).catch(() => null);
    signal.throwIfAborted();
    report(uci, result);
  }
}
