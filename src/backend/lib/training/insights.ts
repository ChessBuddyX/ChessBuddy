import { FREE_WEAKNESS_MOVES } from "@/types/access";
import { replayLine } from "../game-review/analysis/tactical-play/motifs";
import { CLASSIFICATIONS, PHASES, type ClassificationCounts, type TacticalEventType, type TacticalMotif } from "@/types/game-review";
import type { PersonalSolve } from "@/types/puzzle";
import { indicators, isPlayerPly, motifCounts, outcomes, performanceStats, recordPerformance, resultFor, type ReviewedGame } from "./performance";
import { tactics } from "./personal";

const DAY = 86_400_000;

export function windowStart(now: Date, days: number) {
  return Math.floor(now.getTime() / DAY) * DAY - (days - 1) * DAY;
}

export function reviewedTime(review: ReviewedGame) {
  return (review.reviewedAt ?? review.createdAt)?.getTime() ?? 0;
}

function average(values: number[]) {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null;
}

const phaseAdvice = {
  opening: "Develop your minor pieces and check king safety before starting an attack.",
  middlegame: "Before committing to a plan, calculate your opponent’s most forcing reply.",
  endgame: "Check king activity and calculate pawn races before trading pieces.",
};

const skillAdvice = {
  Development: "Try to bring out a new piece before moving a developed piece again.",
  "King safety": "Check whether you can castle safely before opening the center.",
  "Piece activity": "Identify your least active piece and look for a better square.",
  "Space control": "Look for a supported pawn advance that takes squares away from the opponent.",
};

function emptyStats() {
  return { ...outcomes(), moves: 0, weighted: 0, errors: 0, games: 0, gameId: "", lowest: Infinity };
}
function summarize({ weighted, moves, errors, games, gameId, wins, draws, losses }: ReturnType<typeof emptyStats>) {
  return { moves, errors, games, gameId, wins, draws, losses, accuracy: moves ? Math.round(weighted / moves * 10) / 10 : null };
}

export type Period = 9 | 30 | 90;

type DailyTrend = {
  date: string;
  accuracy: number | null;
  tactics: number | null;
  opportunities: number;
  missed: number;
  games?: number;
  errors?: number;
};

// A review can occur in several overlapping dashboard windows.
const notationCache = new WeakMap<object, { played: string; best: string }>();
function notation(event: { fen: string; playedMoveUci: string; bestMoveUci: string }) {
  const cached = notationCache.get(event);
  if (cached) return cached;
  const san = (uci: string) => replayLine(event.fen, [uci])[0]?.san ?? uci;
  const result = { played: san(event.playedMoveUci), best: san(event.bestMoveUci) };
  notationCache.set(event, result);
  return result;
}

interface Opportunity {
  motifs: TacticalMotif[];
  allowed: TacticalMotif[];
  gameId: string;
  nodeId: string;
  beforeNodeId?: string;
  move: number;
  color: "w" | "b";
  played: string;
  best: string;
  missed: boolean;
  loss: number;
}

function sideStats() {
  return { scores: [] as number[], moves: 0, errors: 0, wins: 0, draws: 0, losses: 0 };
}

function breakdown() {
  return new Map<string, number[]>();
}

function record(group: Map<string, number[]>, values: Record<string, number>) {
  for (const [label, value] of Object.entries(values)) {
    if (!Number.isFinite(value)) continue;
    if (!group.has(label)) group.set(label, []);
    group.get(label)!.push(value);
  }
}

function summarizePeriod(reviews: ReviewedGame[], solves: PersonalSolve[], days: Period, now: Date) {
  const start = windowStart(now, days);
  const performance = performanceStats();
  const scores: number[] = [];
  const daily = Array.from({ length: days }, () => ({
    scores: [] as number[], opportunities: 0, missed: 0, errors: 0,
  }));
  const counts = Object.fromEntries(CLASSIFICATIONS.map((key) => [key, 0])) as ClassificationCounts;
  const sides = { white: sideStats(), black: sideStats() };
  const phases = { opening: emptyStats(), middlegame: emptyStats(), endgame: emptyStats() };
  type Example = { gameId: string; nodeId: string; move: number; games: number };
  const openings = new Map<string, ReturnType<typeof emptyStats> & { positions: Map<string, Example> }>();
  const buckets = (Object.keys(tactics) as TacticalEventType[]).map((type) => ({
    type, ...tactics[type], missed: 0, total: 0, events: [] as Opportunity[],
  }));
  const samples: Record<keyof typeof skillAdvice, number[]> = {
    Development: [], "King safety": [], "Piece activity": [], "Space control": [],
  };
  const details = {
    Development: breakdown(), "King safety": breakdown(), "Piece activity": breakdown(), "Space control": breakdown(),
  };
  const results = { wins: 0, draws: 0, losses: 0 };
  for (const review of reviews) {
    const side = review.playerColor;
    const time = reviewedTime(review);
    if (!side || side === "study" || time < start || time > now.getTime()) continue;
    const player = review[side];
    if (!PHASES.some((phase) => player.phases[phase].moveCount > 0)) continue;
    recordPerformance(performance, review, side);

    const gameId = String(review.gameId);
    const day = daily[Math.floor((time - start) / DAY)];
    const stats = sides[side];
    const errors = player.counts.mistake + player.counts.blunder;
    day.scores.push(player.accuracy);
    day.errors += errors;
    stats.scores.push(player.accuracy);
    stats.errors += errors;
    stats.moves += PHASES.reduce((sum, phase) => sum + player.phases[phase].moveCount, 0);
    for (const key of CLASSIFICATIONS) counts[key] += player.counts[key] ?? 0;
    scores.push(player.accuracy);
    const outcome = resultFor(review.result, side);
    if (outcome) {
      results[outcome]++;
      stats[outcome]++;
    }
    const { development, pieceActivity, spaceControl, tacticalPlay } = player.analysis;
    if (development?.sampledPositions) {
      samples.Development.push(development.score);
      samples["King safety"].push(development.kingSafety);
      record(details.Development, {
        "Minor pieces": development.minorDevelopment, "Rook activity": development.rookActivity,
        "Move efficiency": development.moveEfficiency,
      });
    }
    if (pieceActivity?.sampledPositions) {
      samples["Piece activity"].push(pieceActivity.score);
      record(details["Piece activity"], {
        Mobility: pieceActivity.mobility, Coordination: pieceActivity.coordination,
        Centralization: pieceActivity.centralization, Outposts: pieceActivity.outposts,
      });
    }
    if (spaceControl?.sampledPositions) {
      samples["Space control"].push(spaceControl.score);
      record(details["Space control"], {
        Center: spaceControl.centralControl, Territory: spaceControl.territoryControl,
        "Pawn space": spaceControl.pawnSpace, Restriction: spaceControl.opponentRestriction,
      });
    }

    for (const event of tacticalPlay?.events ?? []) {
      if (event.color !== (side === "white" ? "w" : "b")) continue;
      const bucket = buckets.find((item) => item.type === event.type);
      if (!bucket) continue;
      bucket.total++;
      day.opportunities++;
      // Credit a pattern only if the player actually played it. For a miss
      // show Stockfish's alternative and keep opponent replies separate.
      const line = event.missedOpportunity || event.playedMoveUci === event.bestMoveUci ? "best" : "played";
      const patterns = event.motifs ?? [];
      bucket.events.push({
        motifs: [...new Set(patterns.filter((m) => m.line === line).map((m) => m.kind))],
        allowed: [...new Set(patterns.filter((m) => m.line === "reply").map((m) => m.kind))],
        gameId, nodeId: event.nodeId, color: event.color,
        beforeNodeId: event.ply === 1 ? "root" : review.moves?.[event.ply - 2]?.nodeId,
        move: Number(event.fen?.split(" ")[5]) || Math.ceil(event.ply / 2),
        ...notation(event), missed: event.missedOpportunity,
        loss: Math.round(event.evaluationLoss * 1000) / 10,
      });
      if (event.missedOpportunity) {
        bucket.missed++;
        day.missed++;
      }
    }
    for (const phase of PHASES) {
      const { moveCount, accuracy, counts } = player.phases[phase];
      if (!moveCount) continue;
      const targets = [phases[phase]];
      if (phase === "opening" && review.openingName && review.openingName !== "?") {
        const key = review.openingName.split(":")[0].trim() + (side === "white" ? " · White" : " · Black");
        if (!openings.has(key)) openings.set(key, { ...emptyStats(), positions: new Map() });
        const opening = openings.get(key)!;
        targets.push(opening);
        // Match the position before the mistake, including castling and en passant
        // rights. Ignore move counters and count a repeated position once per game.
        const moments = new Map(review.criticalMoments?.filter(m => m.sideToMove === side).map(m => [m.nodeId, m.fen]));
        const seen = new Set<string>();
        for (const move of review.moves ?? []) {
          if (move.phase !== "opening" || !isPlayerPly(review, move.ply, side)) continue;
          if (!["mistake", "blunder"].includes(move.classification)) continue;
          const fen = moments.get(move.nodeId);
          const nodeId = move.ply === 1 ? "root" : review.moves[move.ply - 2]?.nodeId;
          if (!fen || !nodeId) continue;
          const position = fen.split(" ").slice(0, 4).join(" ");
          if (seen.has(position)) continue;
          seen.add(position);
          const previous = opening.positions.get(position);
          if (previous) previous.games++;
          else opening.positions.set(position, { gameId, nodeId, move: Number(fen.split(" ")[5]) || Math.ceil(move.ply / 2), games: 1 });
        }
      }
      for (const stats of targets) {
        stats.games++;
        if (outcome) stats[outcome]++;
        stats.moves += moveCount;
        stats.weighted += accuracy * moveCount;
        stats.errors += counts.mistake + counts.blunder;
        if (accuracy < stats.lowest) {
          stats.lowest = accuracy;
          stats.gameId = gameId;
        }
      }
    }
  }
  const accuracy = average(scores);

  const personal = solves.filter(({ solvedAt }) => solvedAt.getTime() >= start && solvedAt <= now);
  const skills = (Object.keys(samples) as (keyof typeof skillAdvice)[]).flatMap((label) => {
    const values = samples[label].filter(Number.isFinite);
    return values.length ? [{
      label, score: average(values)!, games: values.length, advice: skillAdvice[label],
      details: [...details[label]].map(([name, scores]) => ({ name, score: average(scores)! })),
    }] : [];
  }).sort((a, b) => a.score - b.score);
  return {
    days, games: scores.length, accuracy, counts, results,
    moves: sides.white.moves + sides.black.moves,
    mistakes: counts.mistake, blunders: counts.blunder, inaccuracies: counts.inaccuracy,
    bySide: (["white", "black"] as const).map((side) => {
      const { scores, ...stats } = sides[side];
      return { side, ...stats, games: scores.length, accuracy: average(scores) };
    }),
    ...performance,
    personalSolved: personal.length,
    firstTry: personal.filter((solve) => solve.attempts === 1 && solve.hints === 0).length,
    daily: daily.map(({ scores, errors, opportunities, missed }, i): DailyTrend => ({
      date: new Date(start + i * DAY).toISOString().slice(0, 10),
      games: scores.length, accuracy: average(scores), errors, opportunities, missed,
      tactics: opportunities ? Math.round(1000 * (opportunities - missed) / opportunities) / 10 : null,
    })),
    phases: PHASES.map((name) => ({ name, ...summarize(phases[name]), advice: phaseAdvice[name] })),
    openings: [...openings].map(([name, stats]) => ({
      name, ...summarize(stats),
      example: [...stats.positions.values()].sort((a, b) => b.games - a.games)[0],
    }))
      .sort((a, b) => b.errors - a.errors || a.accuracy! - b.accuracy! || b.games - a.games),
    skills,
    tactics: buckets.filter((item) => item.total).sort((a, b) => b.missed - a.missed || b.total - a.total),
    opportunities: buckets.reduce((total, item) => total + item.total, 0),
    missed: buckets.reduce((total, item) => total + item.missed, 0),
  };
}

export function buildInsights(reviews: ReviewedGame[], solves: PersonalSolve[], days: Period, now: Date) {
  const current = summarizePeriod(reviews, solves, days, now);
  const previous = summarizePeriod(reviews, [], days, new Date(windowStart(now, days) - 1));
  const prior = indicators(previous);
  const priorPatterns = motifCounts(previous);
  return {
    ...current,
    priorBlunders: previous.blunders,
    indicators: indicators(current),
    prior,
    patterns: motifCounts(current).map(row => ({
      ...row, previousRate: priorPatterns.find(p => p.kind === row.kind)?.rate ?? null,
    })),
    delta: current.accuracy !== null && prior.accuracy !== null
      ? Math.round((current.accuracy - prior.accuracy) * 10) / 10 : null,
  };
}

export type Insights = ReturnType<typeof buildInsights> & {
  patternPreviews?: Partial<Record<TacticalMotif, Opportunity[]>>;
};

export function restrictInsights(report: Insights) {
  report.indicators.radar = [];
  report.prior.radar = [];
  report.phases = [];
  // The Activity Map and summary cards retain their own counts.
  for (const day of report.daily) {
    delete day.games;
    delete day.errors;
  }
  // A pattern's first moves may fall outside the preview of its parent category.
  const previews: NonNullable<Insights["patternPreviews"]> = {};
  for (const category of report.tactics) {
    for (const event of category.events) {
      for (const kind of event.motifs) {
        const moves = previews[kind] ??= [];
        if (moves.length < FREE_WEAKNESS_MOVES) moves.push(event);
      }
    }
    category.events = category.events.slice(0, FREE_WEAKNESS_MOVES);
  }
  report.patternPreviews = previews;
}
