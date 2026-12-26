import { CLASSIFICATIONS, PHASES, type ClassificationCounts, type GameReview, type TacticalEventType, type TacticalMotif } from "@/types/game-review";
import type { PersonalSolve } from "@/types/puzzle";
import { tactics } from "./personal";

const DAY = 86_400_000;

export function windowStart(now: Date, days: number) {
  return Math.floor(now.getTime() / DAY) * DAY - (days - 1) * DAY;
}

export function reviewedTime(review: GameReview) {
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
  return { moves: 0, weighted: 0, errors: 0, games: 0, gameId: "", lowest: Infinity };
}
function summarize({ weighted, moves, errors, games, gameId }: ReturnType<typeof emptyStats>) {
  return { moves, errors, games, gameId, accuracy: moves ? Math.round(weighted / moves * 10) / 10 : null };
}

type ReviewedGame = GameReview & { result?: string };

interface Opportunity {
  motifs: TacticalMotif[];
  allowed: TacticalMotif[];
  gameId: string;
  nodeId: string;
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

export function buildInsights(reviews: ReviewedGame[], solves: PersonalSolve[], days: 9 | 30, now: Date) {
  const start = windowStart(now, days);
  const previous: number[] = [];
  const scores: number[] = [];
  const daily = Array.from({ length: days }, () => ({
    scores: [] as number[], opportunities: 0, missed: 0, errors: 0,
  }));
  const counts = Object.fromEntries(CLASSIFICATIONS.map((key) => [key, 0])) as ClassificationCounts;
  const sides = { white: sideStats(), black: sideStats() };
  const phases = { opening: emptyStats(), middlegame: emptyStats(), endgame: emptyStats() };
  const openings = new Map<string, ReturnType<typeof emptyStats>>();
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
    if (!side || side === "study" || time < start - days * DAY || time > now.getTime()) continue;
    const player = review[side];
    if (!PHASES.some((phase) => player.phases[phase].moveCount > 0)) continue;
    if (time < start) {
      previous.push(player.accuracy);
      continue;
    }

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
    if (review.result === "1/2-1/2" || review.result === "1-0" || review.result === "0-1") {
      const outcome = review.result === "1/2-1/2" ? "draws"
        : (review.result === "1-0") === (side === "white") ? "wins" : "losses";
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
        move: Number(event.fen?.split(" ")[5]) || Math.ceil(event.ply / 2),
        played: event.playedMoveUci, best: event.bestMoveUci, missed: event.missedOpportunity,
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
        if (!openings.has(key)) openings.set(key, emptyStats());
        targets.push(openings.get(key)!);
      }
      for (const stats of targets) {
        stats.games++;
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
  const prior = average(previous);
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
    delta: accuracy !== null && prior !== null ? Math.round((accuracy - prior) * 10) / 10 : null,
    personalSolved: personal.length,
    firstTry: personal.filter((solve) => solve.attempts === 1 && solve.hints === 0).length,
    daily: daily.map(({ scores, errors, opportunities, missed }, i) => ({
      date: new Date(start + i * DAY).toISOString().slice(0, 10),
      games: scores.length, accuracy: average(scores), errors, opportunities, missed,
      tactics: opportunities ? Math.round(1000 * (opportunities - missed) / opportunities) / 10 : null,
    })),
    phases: PHASES.map((name) => ({ name, ...summarize(phases[name]), advice: phaseAdvice[name] })),
    openings: [...openings].map(([name, stats]) => ({ name, ...summarize(stats) }))
      .sort((a, b) => b.errors - a.errors || a.accuracy! - b.accuracy! || b.games - a.games),
    skills,
    tactics: buckets.filter((item) => item.total).sort((a, b) => b.missed - a.missed || b.total - a.total),
    opportunities: buckets.reduce((total, item) => total + item.total, 0),
    missed: buckets.reduce((total, item) => total + item.missed, 0),
  };
}

export type Insights = ReturnType<typeof buildInsights>;
