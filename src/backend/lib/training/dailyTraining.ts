import { MOTIF_LABELS, PHASES, type TacticalMotif } from "@/types/game-review";
import { reviewedTime, windowStart, type Insights } from "./insights";
import { secondsAtStart, type ReviewedGame } from "./performance";

type Drill = { name: string; reason: string; href: string };
type Candidate = Drill & { topic: string; score: number; followUp: string };

const tacticalPrompts: Record<TacticalMotif, string> = {
  fork: "Find a double attack",
  pin: "Find the pinned piece",
  skewer: "Look for a skewer",
  discoveredAttack: "Uncover an attack",
  deflection: "Draw the defender away",
  overloadedDefender: "Find the overloaded piece",
  zwischenzug: "Find the in-between move",
  removingDefender: "Remove the defender",
};

const warmups = [
  "Calculate the reply before moving",
  "Compare two candidate moves",
  "Find every undefended piece",
  "Check for forcing moves first",
  "Identify your opponent’s threat",
];

function position(gameId: string, nodeId: string) {
  return "/games/" + gameId + "?nodeId=" + encodeURIComponent(nodeId);
}

export function dailyTraining(reviews: ReviewedGame[], report: Insights, now: Date): Drill[] {
  const day = Math.floor(now.getTime() / 86400000);
  const start = windowStart(now, report.days);
  const candidates: Candidate[] = [];
  const patterns = new Map(report.patterns.map(row => [row.kind, row]));

  for (const category of report.tactics) {
    for (const event of category.events) {
      if (!event.missed || !event.beforeNodeId) continue;
      const pattern = event.motifs.map(kind => patterns.get(kind))
        .sort((a, b) => (b?.games ?? 0) - (a?.games ?? 0))[0];
      const label = pattern ? MOTIF_LABELS[pattern.kind] : category.label;
      const stats = pattern ?? category;
      candidates.push({
        topic: label,
        score: 4 + Math.min(4, stats.missed) + stats.missed / stats.total + Math.min(2, (event.loss || 0) / 10),
        name: (pattern ? tacticalPrompts[pattern.kind] : "Find a stronger move") + " · Move " + event.move,
        followUp: "Calculate the best reply · Move " + event.move,
        reason: label + " · " + stats.missed + " of " + stats.total + " missed",
        href: position(event.gameId, event.beforeNodeId),
      });
    }
  }

  for (const opening of report.openings) {
    const example = opening.example;
    if (!example) continue;
    candidates.push({
      topic: "opening",
      score: 4 + Math.min(5, opening.errors) + Math.min(2, example.games - 1),
      name: "Repair your opening · Move " + example.move,
      followUp: "Compare two opening moves · Move " + example.move,
      reason: opening.name + " · " + opening.errors + (opening.errors === 1 ? " error" : " errors"),
      href: position(example.gameId, example.nodeId),
    });
  }

  for (const review of reviews) {
    const side = review.playerColor;
    const time = reviewedTime(review);
    if (!side || side === "study" || time < start || time > now.getTime()) continue;
    const player = review[side];
    if (!PHASES.some(phase => player.phases[phase].moveCount)) continue;
    const gameId = String(review.gameId);
    const starts = (review.firstTurn === "b" ? "black" : "white") === side;
    for (const [i, move] of (review.moves ?? []).entries()) {
      if ((move.ply % 2 === 1) !== starts || !["mistake", "blunder"].includes(move.classification)) continue;
      const before = move.ply === 1 ? "root" : review.moves[i - 1]?.nodeId;
      if (!before) continue;
      const href = position(gameId, before);
      const seconds = secondsAtStart(review, i);
      const phase = report.phases.find(p => p.name === move.phase);
      const urgency = move.classification === "blunder" ? 2 : 0;
      if (seconds !== undefined && seconds <= 30) {
        candidates.push({
          topic: "clock", score: 5 + urgency + Math.min(3, report.pressure.low.blunders),
          name: "Replay a time-pressure decision",
          followUp: "Find a safe move in 30 seconds",
          reason: Math.ceil(seconds) + "s left · " + move.classification + " as " + side,
          href,
        });
      }
      if (phase?.errors && phase.accuracy !== null) {
        candidates.push({
          topic: phase.name, score: 2 + urgency + Math.min(3, phase.errors) + (100 - phase.accuracy) / 25,
          name: "Find a better " + phase.name + " move",
          followUp: "Check your opponent’s " + phase.name + " threats",
          reason: phase.name + " · " + phase.accuracy + "% accuracy · " + phase.errors + (phase.errors === 1 ? " error" : " errors"),
          href,
        });
      }
    }

    const { development, pieceActivity, spaceControl } = player.analysis;
    const skills = [
      ["King safety", development?.sampledPositions ? development.kingSafety : undefined, "Check your castling choices", "Find weaknesses near your king"],
      ["Development", development?.sampledPositions ? development.score : undefined, "Look for wasted opening moves", "Find a faster way to develop"],
      ["Piece activity", pieceActivity?.sampledPositions ? pieceActivity.score : undefined, "Improve your least active piece", "Find an outpost for a minor piece"],
      ["Space control", spaceControl?.sampledPositions ? spaceControl.score : undefined, "Find a way to gain space", "Compare two central pawn breaks"],
    ] as const;
    for (const [label, value, name, followUp] of skills) {
      const skill = report.skills.find(item => item.label === label);
      if (!skill || skill.score >= 80 || value === undefined || value > skill.score) continue;
      candidates.push({
        topic: label, score: (100 - skill.score) / 12, name, followUp,
        reason: label + " · " + skill.score + "/100 across " + skill.games + (skill.games === 1 ? " game" : " games"),
        href: "/games/" + gameId + "/review",
      });
    }
  }

  // Rotate the strongest distinct topics and their examples on the UTC puzzle day.
  // Sorting ties by URL keeps the plan independent of database return order.
  candidates.sort((a, b) => b.score - a.score || a.href.localeCompare(b.href));
  const topics = [...new Set(candidates.map(c => c.topic))];
  const pool = Math.min(4, topics.length);
  // With four or more needs, pair a top-two need with a different supporting
  // exercise each day. Fall through to other topics for overlapping positions.
  const order = pool === 4
    ? [day % 2, 2 + (day % 2), 1 - day % 2, 3 - day % 2]
    : Array.from({ length: pool }, (_, i) => (day + i) % pool);
  const selected: Drill[] = [];
  for (const topic of [...order.map(i => topics[i]), ...topics.slice(pool)]) {
    const examples = candidates.filter(c => c.topic === topic && !selected.some(s => s.href === c.href));
    if (!examples.length) continue;
    const cycle = pool === 4 ? Math.floor(day / 2) : day;
    const { name, followUp, reason, href } = examples[cycle % Math.min(examples.length, 3)];
    selected.push({ name: examples.length === 1 && cycle % 2 ? followUp : name, reason, href });
    if (selected.length === 2) break;
  }

  // Sparse histories still get exercises without attributing imaginary mistakes.
  if (selected.length < 2 && report.personalSolved > report.firstTry) {
    selected.push({
      name: day % 2 ? "Solve a house without hints" : "Plan the whole line before moving",
      reason: report.firstTry + " of " + report.personalSolved + " personal puzzles solved first try without hints",
      href: "/puzzles?tab=practice",
    });
  }
  while (selected.length < 2) {
    const daily = !selected.some(task => task.href === "/puzzles?tab=daily");
    selected.push({
      name: warmups[(day + selected.length) % warmups.length],
      reason: daily ? "Try this on the daily puzzle" : "Try this in your next house",
      href: daily ? "/puzzles?tab=daily" : "/puzzles?tab=practice",
    });
  }
  return selected;
}
