import type { GameReview, TacticalMotif } from "@/types/game-review";
import type { GameMetadata } from "@/types/chess/game";

export type ReviewedGame = GameReview & Pick<GameMetadata, "result" | "clocks"> & {
  firstTurn?: string;
  timeClass?: string;
  timeControl?: string;
};

export function resultFor(result: string | undefined, side: "white" | "black") {
  if (result === "1/2-1/2") return "draws";
  if (result === "1-0" || result === "0-1") return (result === "1-0") === (side === "white") ? "wins" : "losses";
}

export function outcomes() {
  return { wins: 0, draws: 0, losses: 0 };
}

function clockBucket() {
  return { moves: 0, mistakes: 0, blunders: 0 };
}

export function performanceStats() {
  return {
    conversion: { ...outcomes(), comebacks: 0, behind: 0, eligible: 0 },
    pressure: { low: clockBucket(), normal: clockBucket(), games: 0 },
  };
}

// Imported positions may start with Black. Ply one belongs to the starting side.
export function isPlayerPly(review: ReviewedGame, ply: number, side: "white" | "black") {
  const first = review.firstTurn === "b" ? "black" : "white";
  return (ply % 2 === 1) === (side === first);
}

// PGN timestamps are taken after a move. The player's last stamp includes
// the increment and represents the clock at the start of this decision.
export function secondsAtStart(review: ReviewedGame, index: number) {
  const prior = review.moves[index - 2];
  if (!prior || prior.ply + 2 !== review.moves[index].ply || review.timeClass === "daily" || review.timeControl?.includes("/")) return;
  const seconds = review.clocks?.[prior.nodeId];
  if (typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0) return seconds;
}

export function recordPerformance(stats: ReturnType<typeof performanceStats>, review: ReviewedGame, side: "white" | "black") {
  const { conversion, pressure } = stats;
  const outcome = resultFor(review.result, side);
  const moves = review.moves ?? [];
  let eligible = false;
  const sign = side === "white" ? 1 : -1;
  let ahead = false, behind = false, timed = false;
  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    if (!isPlayerPly(review, move.ply, side)) continue;
    if (outcome && Number.isFinite(move.evaluationBeforeWhiteCp)) eligible = true;
    // Require an advantage on two consecutive decisions and throughout the reply.
    const prior = moves[i - 2];
    if (outcome && prior && prior.ply + 2 === move.ply && moves[i - 1].ply + 1 === move.ply) {
      const values = [prior, moves[i - 1], move].map(m => sign * m.evaluationBeforeWhiteCp);
      if (!ahead && values.every(cp => cp >= 300)) {
        conversion[outcome]++;
        ahead = true;
      }
      if (!behind && values.every(cp => cp <= -300)) {
        conversion.behind++;
        if (outcome === "wins") conversion.comebacks++;
        behind = true;
      }
    }

    const seconds = secondsAtStart(review, i);
    if (seconds === undefined) continue;
    const bucket = seconds <= 30 ? pressure.low : pressure.normal;
    bucket.moves++;
    if (move.classification === "mistake") bucket.mistakes++;
    if (move.classification === "blunder") bucket.blunders++;
    timed = true;
  }
  if (eligible) conversion.eligible++;
  if (timed) pressure.games++;
}

type Sample = {
  games: number;
  moves: number;
  accuracy: number | null;
  blunders: number;
  opportunities: number;
  missed: number;
  phases: { name: string; accuracy: number | null }[];
  skills: { label: string; score: number }[];
  tactics: { events: { motifs: TacticalMotif[]; missed: boolean; gameId: string }[] }[];
};

function round(n: number) {
  return Math.round(n * 10) / 10;
}

export function indicators(report: Sample) {
  const { opportunities, missed, accuracy, moves, games, blunders } = report;
  const tactics = opportunities ? round(100 * (opportunities - missed) / opportunities) : null;
  const skill = (name: string) => report.skills.find(s => s.label === name)?.score ?? null;
  return {
    games, accuracy, tactics, blunderRate: moves ? round(100 * blunders / moves) : null,
    radar: [
      { label: "Tactics", score: tactics },
      ...report.phases.map(p => ({ label: p.name[0].toUpperCase() + p.name.slice(1), score: p.accuracy })),
      { label: "Activity", score: skill("Piece activity") },
      { label: "King safety", score: skill("King safety") },
    ],
  };
}

export function motifCounts(report: Sample) {
  const rows = new Map<TacticalMotif, { total: number; missed: number; games: Set<string> }>();
  for (const category of report.tactics) {
    for (const event of category.events) {
      for (const kind of event.motifs) {
        const row = rows.get(kind) ?? { total: 0, missed: 0, games: new Set<string>() };
        row.total++;
        if (event.missed) {
          row.missed++;
          row.games.add(event.gameId);
        }
        rows.set(kind, row);
      }
    }
  }
  return [...rows].map(([kind, row]) => ({
    kind, total: row.total, missed: row.missed, games: row.games.size, rate: round(100 * row.missed / row.total),
  })).sort((a, b) => b.games - a.games || b.missed - a.missed || b.total - a.total);
}
