import { Chess } from "chess.js";
import { assessCombination, estimateRating } from "./combination";
import type { TacticalMotif } from "@/types/game-review";
import { savedMotifs } from "@/backend/lib/game-review/analysis/tactical-play/motifs";
import { MOTIF_LABELS } from "@/types/game-review";
import type { GameReview, TacticalEventType } from "@/types/game-review";
import type { MainlineData } from "@/backend/lib/games/getMainline";
import type { GameMetadata } from "@/types/chess/game";
import type { PracticeQueueProgress } from "@/types/puzzle";

export const LEVEL_SIZE = 10;
export const PERSONAL_INTERVAL = 4;

export function housesSolved(queue?: PracticeQueueProgress) {
  return queue?.rated ? (queue.batchNumber - 1) * LEVEL_SIZE + queue.completedPuzzleIds.length : 0;
}

export const tactics: Record<TacticalEventType, { label: string; advice: string }> = {
  offensive: { label: "Attacking chances", advice: "Check forcing moves first. Look for checks, captures and direct threats." },
  defensive: { label: "Defensive resources", advice: "Before choosing a move, find your opponent’s next check or capture and test a defense." },
  punishment: { label: "Punishing mistakes", advice: "After an opponent’s mistake, look for loose pieces and forcing replies before continuing your plan." },
  accuracy: { label: "Move selection", advice: "Compare two candidate moves and calculate the strongest reply to each." },
};

function name(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() && value !== "?" ? value.trim().slice(0, 48) : fallback;
}

export type Weaknesses = Partial<Record<TacticalMotif, number>>;

export function weaknessWeights(reviews: GameReview[]): Weaknesses {
  const totals = new Map<TacticalMotif, { missed: number; seen: number }>();
  for (const review of reviews) {
    const side = review.playerColor;
    if (!side || side === "study") continue;
    for (const event of review[side]?.analysis?.tacticalPlay?.events ?? []) {
      if (event.color !== side[0]) continue;
      const line = event.missedOpportunity || event.playedMoveUci === event.bestMoveUci ? "best" : "played";
      const kinds = new Set(event.motifs?.filter((m) => m.line === line).map((m) => m.kind));
      for (const kind of kinds) {
        const stats = totals.get(kind) ?? { missed: 0, seen: 0 };
        stats.seen++;
        if (event.missedOpportunity) stats.missed++;
        totals.set(kind, stats);
      }
    }
  }
  const weights: Weaknesses = {};
  for (const [kind, { missed, seen }] of totals) {
    // Smooth small samples and cap the bonus so one theme can't dominate indefinitely.
    if (missed >= 2) weights[kind] = (missed + 1) / (seen + 2) * (1 - Math.exp(-missed / 3));
  }
  return weights;
}

export function personalCandidates(review: GameReview, mainline: MainlineData, metadata?: GameMetadata, weights: Weaknesses = {}) {
  const side = review.playerColor;
  if (!side || side === "study") return [];
  const color = side === "white" ? "w" : "b";
  const events = new Map(review[side].analysis.tacticalPlay.events
    .filter((event) => event.color === color && event.missedOpportunity)
    .map((event) => [event.nodeId, event]));

  const candidates = [];
  const seen = new Set<string>();
  for (const move of review.moves) {
    const source = mainline.moves[move.ply - 1];
    if (!source || source.nodeId !== move.nodeId || source.move.color !== color) continue;
    const event = events.get(source.nodeId);
    if (!event && move.classification !== "blunder" && move.classification !== "mistake") continue;
    if (source.uci === move.bestMoveUci || move.bestLineUci[0] !== move.bestMoveUci) continue;

    const fen = source.beforeFen;
    const positionKey = fen.split(" ").slice(0, 4).join(" ");
    if (seen.has(positionKey)) continue;
    const board = new Chess(fen);
    if (board.turn() !== color) continue;
    const legal = board.moves({ verbose: true });
    const best = legal.find((option) => option.lan === move.bestMoveUci);
    const played = legal.find((option) => option.lan === source.uci);
    if (!best || !played || legal.length < 2) continue;

    const result = assessCombination(fen, move);
    if (!result || "nextFen" in result) continue;
    seen.add(positionKey);
    const type = event?.type ?? "accuracy";
    const mate = result.payoff === "mate";
    const prev = mainline.moves[move.ply - 2]?.move;
    const evidence = event ? savedMotifs(event, prev?.captured ? prev.to : undefined) : [];
    const motifs = evidence.filter((item) => item.line === "best");
    const labels = motifs.map(({ kind }) => MOTIF_LABELS[kind]);
    const rating = estimateRating(result, motifs.map((item) => item.kind));
    const focus = mate ? "Mate in " + result.branches.length : labels[0] ?? tactics[type].label;
    const explanation = result.payoff === "defense" ? "This line saves the position against the best reply."
      : mate ? "The combination ends in checkmate." : "This combination wins material.";
    const prior = mainline.moves[move.ply - 2];
    let setup;
    if (prior && prior.move.color !== color) {
      const replay = new Chess(prior.beforeFen);
      const last = replay.moves({ verbose: true }).find((m) => m.lan === prior.uci);
      if (last && last.after === board.fen()) {
        setup = { initialFen: prior.beforeFen, lastMove: { from: last.from, to: last.to } };
      }
    }
    const puzzle = {
      ...setup, fen, rating, sideToMove: color, verified: true,
      solutionMoves: result.solution,
      themes: [...new Set([move.phase, focus, ...labels, move.classification])],
      sourceNodeId: source.nodeId, sourcePly: move.ply,
      playedMoveUci: source.uci, classification: move.classification,
      difficulty: rating < 1000 ? "easy" : rating < 1500 ? "medium" : "hard",
      personal: {
        white: name(metadata?.white, color === "w" ? "You" : "Opponent"),
        black: name(metadata?.black, color === "b" ? "You" : "Opponent"),
        gameId: String(review.gameId), nodeId: source.nodeId,
        moveNumber: Number(fen.split(" ")[5]), played: played.san, best: best.san,
        focus, depth: review.depth,
        explanation: [...motifs.map((item) => item.explanation), explanation].join(" "),
      },
    };
    const weakness = Math.max(0, ...motifs.map((m) => weights[m.kind] ?? 0));
    const priority = move.expectedPointsLoss + weakness + (motifs.length ? 0.15 : 0) +
      (mate ? 0.3 : 0) + Math.min(0.25, (result.branches.length - 1) * 0.08);
    candidates.push({ puzzle, priority });
  }
  return candidates.sort((a, b) => b.priority - a.priority).slice(0, 3).map((entry) => entry.puzzle);
}

export const levelFloor = (house: number) => 300 + Math.floor((house - 1) / LEVEL_SIZE) * 100;

export function firstEligibleHouse(rating: number, earliest: number) {
  if (!Number.isFinite(rating) || rating < 300 || rating >= 2900) return null;
  const start = Math.floor((rating - 300) / 100) * LEVEL_SIZE + 1;
  // Prefer the nearest ten-point slot. Allow a later house for spacing,
  // but never cross the level boundary or drift more than 50 points.
  const house = Math.max(earliest, start, Math.ceil((rating - 300) / 10));
  if (house > start + LEVEL_SIZE - 1 || Math.abs(305 + (house - 1) * 10 - rating) > 50) return null;
  return house;
}

// Absolute house numbers keep three regular houses between personal exercises.
export function planHouses(
  base: string[], offset: number, completed: number, lastPersonal: number,
  options: { id: string; availableHouse: number; rating: number }[],
) {
  const result = [...base];
  const remaining = [...options];
  for (let i = completed; i < base.length && remaining.length; i++) {
    const house = offset + i + 1;
    if (house - lastPersonal < PERSONAL_INTERVAL) continue;
    const index = remaining.findIndex((p) => p.availableHouse <= house && firstEligibleHouse(p.rating, house) === house);
    if (index < 0) continue;
    result[i] = remaining.splice(index, 1)[0].id;
    lastPersonal = house;
  }
  return result;
}
