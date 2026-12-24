import { calculateMoveAccuracy, winPercent } from "../../engine/accuracy";

import type {
  TacticalColor,
  TacticalEventType,
  TacticalPlayAnalysis,
  TacticalPlayEvent,
} from "@/types/game-review";
import { Chess, type Square } from "chess.js";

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
}

export interface TacticalAccumulator {
  sampledPositions: number;
  sampledPositionsByColor: Record<TacticalColor, number>;
  events: TacticalPlayEvent[];
  seenSequences: Set<string>;
}

type PromotionPiece = "q" | "r" | "b" | "n";

interface ParsedUci {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
}

interface MoveFacts {
  capture: boolean;
  check: boolean;
  promotion: boolean;
  checkmate: boolean;
}

interface LineFacts {
  material: number;
  san: string[];
  isLegal: boolean;
  hasForcingMove: boolean;
  containsCapture: boolean;
  containsCheck: boolean;
  containsPromotion: boolean;
  containsMate: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function parseUci(uci: string): ParsedUci | null {
  const match = uci.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/i);

  if (!match) return null;

  return {
    from: match[1] as Square,
    to: match[2] as Square,
    promotion: match[3]?.toLowerCase() as PromotionPiece | undefined,
  };
}

function inspectMove(fen: string, uci: string): MoveFacts | null {
  try {
    const chess = new Chess(fen);
    const parsed = parseUci(uci);

    if (!parsed) return null;

    const move = chess.move({
      from: parsed.from,
      to: parsed.to,
      promotion: parsed.promotion,
    });

    if (!move) return null;

    return {
      capture: Boolean(move.captured),
      check: chess.isCheck(),
      promotion: move.isPromotion(),
      checkmate: chess.isCheckmate(),
    };
  } catch {
    return null;
  }
}

/**
 * Replays the actual UCI principal variation on a legal chess position.
 * A forcing signal is only recorded when the line contains a legal
 * capture, check, promotion, or checkmate.
 */
function inspectLine(fen: string, pv: string[]): LineFacts {
  const result: LineFacts = {
    material: 0,
    san: [],
    isLegal: true,
    hasForcingMove: false,
    containsCapture: false,
    containsCheck: false,
    containsPromotion: false,
    containsMate: false,
  };

  if (pv.length === 0) {
    result.isLegal = false;
    return result;
  }

  try {
    const chess = new Chess(fen);

    for (const uci of pv.slice(0, 5)) {
      const parsed = parseUci(uci);

      if (!parsed) {
        result.isLegal = false;
        break;
      }

      const move = chess.move({
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      });

      if (!move) {
        result.isLegal = false;
        break;
      }

      const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      const gain = (move.captured ? values[move.captured] : 0) +
        (move.promotion ? values[move.promotion] - 1 : 0);
      result.material += result.san.length % 2 === 0 ? gain : -gain;
      result.san.push(move.san);
      const capture = Boolean(move.captured);
      const check = chess.isCheck();
      const promotion = move.isPromotion();
      const mate = chess.isCheckmate();

      result.containsCapture ||= capture;
      result.containsCheck ||= check;
      result.containsPromotion ||= promotion;
      result.containsMate ||= mate;

      result.hasForcingMove ||= capture || check || promotion || mate;

      if (chess.isGameOver()) break;
    }
  } catch {
    result.isLegal = false;
  }

  return result;
}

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

  const bestMoveFacts = inspectMove(input.fen, input.bestMoveUci);
  const playedMoveFacts = inspectMove(input.fen, input.playedMoveUci);

  if (!bestMoveFacts || !playedMoveFacts) return;

  const bestLineFacts = inspectLine(input.fen, input.bestLineUci);
  const playedLineFacts = inspectLine(input.fen, input.playedLineUci);

  if (!bestLineFacts.isLegal || !playedLineFacts.isLegal) return;

  const bestMoveIsForcing =
    bestMoveFacts.capture ||
    bestMoveFacts.check ||
    bestMoveFacts.promotion ||
    bestMoveFacts.checkmate;

  const bestLineIsTactical =
    bestMoveIsForcing || bestLineFacts.hasForcingMove;

  const playedLineIsTactical =
    playedMoveFacts.capture ||
    playedMoveFacts.check ||
    playedMoveFacts.promotion ||
    playedMoveFacts.checkmate ||
    playedLineFacts.hasForcingMove;

  const chess = new Chess(input.fen);
  const playedBestMove = input.bestMoveUci === input.playedMoveUci;
  const bestExpectedPoints = winPercent(input.bestScore, input.bestMate) / 100;
  const playedExpectedPoints = winPercent(input.playedScore, input.playedMate) / 100;
  const evaluationLoss = clamp(bestExpectedPoints - playedExpectedPoints, 0, 1);
  const missedMate = (input.bestMate ?? 0) > 0 && (input.playedMate ?? 0) <= 0;
  const allowsMate = (input.playedMate ?? 0) < 0 && (input.bestMate ?? 0) >= 0;
  // Five percentage points is a reporting threshold, not a confidence interval.
  const missedOpportunity = !playedBestMove && (evaluationLoss >= 0.05 || missedMate || allowsMate);
  if (!bestLineIsTactical && !playedLineIsTactical && !missedOpportunity && !chess.isCheck()) return;
  if (chess.moves().length === 1) return;

  const type: TacticalEventType = chess.isCheck() || allowsMate ? "defensive"
    : input.opponentMadeTacticalError && bestLineIsTactical ? "punishment"
    : bestMoveIsForcing || missedMate ? "offensive" : "accuracy";
  const score = calculateMoveAccuracy(input.bestScore, input.bestMate, input.playedScore, input.playedMate);

  const sequenceKey = getSequenceKey(
    input.nodeId,
    input.color,
    input.bestLineUci,
  );

  if (accumulator.seenSequences.has(sequenceKey)) return;

  accumulator.seenSequences.add(sequenceKey);

  accumulator.events.push({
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
