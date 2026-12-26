import { calculateMoveAccuracy, winPercent } from "../../engine/accuracy";

import type {
  TacticalColor,
  TacticalEventType,
  TacticalPlayAnalysis,
  TacticalPlayEvent,
} from "@/types/game-review";
import { Chess, type Move } from "chess.js";
import { compareMotifs, gain, replayLine } from "./motifs";

export interface TacticalMoveInput {
  nodeId: string;
  fen: string;
  ply: number;
  color: TacticalColor;

  bestMoveUci: string;
  bestLineUci: string[];

  playedMoveUci: string;
  playedLineUci: string[];

  bestScore: number;
  bestMate: number | null;

  playedScore: number;
  playedMate: number | null;

  opponentMadeTacticalError?: boolean;
  previousCapture?: string;
}

export interface TacticalAccumulator {
  sampledPositions: number;
  sampledPositionsByColor: Record<TacticalColor, number>;
  events: TacticalPlayEvent[];
  seenSequences: Set<string>;
}

function isForcing(move: Move) {
  return Boolean(move.captured || move.promotion || /[+#]$/.test(move.san));
}

function inspectLine(fen: string, pv: string[]) {
  const moves = replayLine(fen, pv);
  return {
    moves,
    material: moves.reduce((sum, move, i) => sum + (i % 2 === 0 ? gain(move) : -gain(move)), 0),
    san: moves.map((move) => move.san),
    hasForcingMove: moves.some(isForcing),
    containsMate: moves.some((move) => move.san.endsWith("#")),
  };
}

type LineFacts = ReturnType<typeof inspectLine>;

function getSequenceKey(
  nodeId: string,
  color: TacticalColor,
  bestLine: string[],
): string {
  return `${nodeId}:${color}:${bestLine.slice(0, 4).join(":")}`;
}

// Use short, legally replayed lines. A deeper unrelated capture is weak evidence.
function explain(input: TacticalMoveInput, best: LineFacts, played: LineFacts,
    type: TacticalEventType, missed: boolean, loss: number) {
  if (!missed) return input.bestMoveUci === input.playedMoveUci
    ? best.san[0] + " matches Stockfish's first choice."
    : played.san[0] + " is a close alternative to " + best.san[0] + ".";
  const reason = (input.bestMate ?? 0) > 0 && (input.playedMate ?? 0) <= 0
    ? "Missed forced mate in " + input.bestMate + "."
    : (input.playedMate ?? 0) < 0 && (input.bestMate ?? 0) >= 0
    ? "The move allows forced mate in " + Math.abs(input.playedMate!) + "."
    : type === "defensive" ? "Missed a stronger defense."
    : type === "punishment" ? "Missed a chance to exploit the previous error."
    : best.san[0].includes("=") ? "Missed a stronger promotion."
    : best.san[0].includes("+") ? "A check forces a response."
    : best.san[0].includes("x") ? "A capture gives better prospects."
    : "A stronger continuation was available.";
  const reply = played.san.length > 1
    ? " Stockfish's reply line is " + played.san.slice(1).join(" ") + "." : "";
  // Only compare material at matching horizons. The line may continue.
  const difference = best.material - played.material;
  const material = difference > 0 && best.san.length === played.san.length &&
    !best.containsMate && !played.containsMate
    ? " After " + best.san.length + " plies the better line leaves you about " +
      difference + " pawn units ahead of the played line." : "";
  return reason + " You played " + played.san[0] + "." + reply +
    " Compare " + best.san.join(" ") + "." + material + " Estimated score loss " +
    (loss * 100).toFixed(1) + " percentage points.";
}

export function createTacticalPlayAccumulator(): TacticalAccumulator {
  return {
    sampledPositions: 0,
    sampledPositionsByColor: {
      w: 0,
      b: 0,
    },
    events: [],
    seenSequences: new Set<string>(),
  };
}

export function addTacticalPlaySample(
  accumulator: TacticalAccumulator,
  input: TacticalMoveInput,
): void {
  accumulator.sampledPositions++;
  accumulator.sampledPositionsByColor[input.color]++;

  if (input.bestLineUci[0] !== input.bestMoveUci || input.playedLineUci[0] !== input.playedMoveUci) return;
  const bestLineFacts = inspectLine(input.fen, input.bestLineUci);
  const playedLineFacts = inspectLine(input.fen, input.playedLineUci);
  if (!bestLineFacts.moves.length || !playedLineFacts.moves.length) return;
  const bestMoveIsForcing = isForcing(bestLineFacts.moves[0]);
  const playedLineIsTactical = playedLineFacts.hasForcingMove;

  const chess = new Chess(input.fen);
  if (chess.turn() !== input.color || chess.moves().length < 2) return;
  const playedBestMove = input.bestMoveUci === input.playedMoveUci;
  const bestExpectedPoints = winPercent(input.bestScore, input.bestMate) / 100;
  const playedExpectedPoints = winPercent(input.playedScore, input.playedMate) / 100;
  const evaluationLoss = Math.max(0, Math.min(1, bestExpectedPoints - playedExpectedPoints));
  const missedMate = (input.bestMate ?? 0) > 0 && (input.playedMate ?? 0) <= 0;
  const allowsMate = (input.playedMate ?? 0) < 0 && (input.bestMate ?? 0) >= 0;
  // Five percentage points is a reporting threshold, not a confidence interval.
  const missedOpportunity = !playedBestMove && (evaluationLoss >= 0.05 || missedMate || allowsMate);
  const motifs = compareMotifs(bestLineFacts.moves, playedLineFacts.moves, missedOpportunity, input.previousCapture);
  const bestHasMotif = motifs.some((item) => item.line === "best");
  const bestLineIsTactical = bestLineFacts.hasForcingMove || bestHasMotif;
  if (!bestLineIsTactical && !playedLineIsTactical && !motifs.length && !missedOpportunity && !chess.isCheck()) return;

  const type: TacticalEventType = chess.isCheck() || allowsMate ? "defensive"
    : input.opponentMadeTacticalError && bestLineIsTactical ? "punishment"
    : bestMoveIsForcing || bestHasMotif || missedMate ? "offensive" : "accuracy";
  const score = calculateMoveAccuracy(input.bestScore, input.bestMate, input.playedScore, input.playedMate);

  const sequenceKey = getSequenceKey(
    input.nodeId,
    input.color,
    input.bestLineUci,
  );

  if (accumulator.seenSequences.has(sequenceKey)) return;

  accumulator.seenSequences.add(sequenceKey);

  accumulator.events.push({
    motifs,
    nodeId: input.nodeId,
    fen: input.fen,
    ply: input.ply,
    color: input.color,
    type,
    score,
    bestMoveUci: input.bestMoveUci,
    playedMoveUci: input.playedMoveUci,
    bestLineUci: input.bestLineUci,
    playedLineUci: input.playedLineUci,
    bestExpectedPoints,
    playedExpectedPoints,
    evaluationLoss,
    playedBestMove,
    missedOpportunity,
    description: explain(input, bestLineFacts, playedLineFacts, type, missedOpportunity, evaluationLoss),
  });
}

function calculateCategoryScore(
  events: TacticalPlayEvent[],
  type: TacticalEventType,
): number | null {
  const matching = events.filter((event) => event.type === type);

  if (matching.length === 0) return null;

  const total = matching.reduce(
    (sum, event) => sum + event.score,
    0,
  );

  return total / matching.length;
}

export function finalizeTacticalPlay(
  accumulator: TacticalAccumulator,
  color: TacticalColor,
): TacticalPlayAnalysis {
  const events = accumulator.events.filter(
    (event) => event.color === color,
  );

  const offensive = calculateCategoryScore(events, "offensive");
  const defensive = calculateCategoryScore(events, "defensive");
  const accuracy = calculateCategoryScore(events, "accuracy");
  const punishment = calculateCategoryScore(events, "punishment");

  const score = events.length > 0
    ? events.reduce((sum, event) => sum + event.score, 0) / events.length
    : null;

  const successful = events.filter(
    (event) => !event.missedOpportunity,
  ).length;

  const missed = events.length - successful;

  const defensiveResources = events.filter(
    (event) => event.type === "defensive" && !event.missedOpportunity,
  ).length;

  const tacticalErrors = events.filter(
    (event) => event.missedOpportunity,
  ).length;

  return {
    score,
    opportunities: events.length,
    successful,
    missed,
    defensiveResources,
    tacticalErrors,
    offensive,
    defensive,
    accuracy,
    punishment,
    sampledPositions: accumulator.sampledPositionsByColor[color],
    events,
  };
}
