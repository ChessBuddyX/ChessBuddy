import { bySkill, comparisonWindow, focuses, improvementThreshold, minimumChances, minimumGames,
  type Focus, type GameComparison, type GameSample, type Ratings, type TrainingProfile, type TrainingRound } from "@/lib/learnTraining";
import { MOTIF_LABELS, type TacticalMotif } from "@/types/game-review";
import { puzzleMotifs } from "@/lib/learnPuzzles";

type Pattern = Focus | TacticalMotif;
type Start = { at: number; focus: Focus };
export type TrainingStarts = Partial<Record<Pattern, Start>>;
type Result = Omit<GameSample, "games">;
type Observation = Result & { id: string; at: number; dayOnly?: boolean };
export type GameEvidence = Partial<Record<Pattern, Observation[]>>;
export type GameDate = { playedAt?: Date; source?: string; metadata?: { date?: string } };

// Only credit the concept taught by the drill. Some recommended lessons
// (e.g. building a battery for skewers) teach related, but different, ideas.
const lessons: Record<string, TacticalMotif> = {
  "set-up-a-fork": "fork", "open-mask": "discoveredAttack", deflect: "deflection",
  overload: "overloadedDefender", "in-between": "zwischenzug",
};

export async function trainingStarts(rounds: TrainingRound[], previous?: TrainingStarts, ratings?: Ratings,
  profile?: TrainingProfile) {
  const starts = { ...previous };
  function remember(key: Pattern, focus: Focus, at: number) {
    if (Number.isFinite(at) && (!starts[key] || starts[key].at > at)) starts[key] = { focus, at };
  }
  if (!previous) {
    for (const focus of focuses) {
      for (const row of ratings?.[focus]?.history ?? []) {
        if (row.finishedAt) remember(focus, focus, Date.parse(row.finishedAt));
      }
    }
  }
  if (!rounds.length) return starts;
  const { ratedExercise } = await import("@/lib/trainingCatalog");
  const { savedLibraryEntry } = await import("../puzzles/woodpecker");
  for (const { focus, answers, finishedAt } of rounds.flatMap(bySkill)) {
    if (!finishedAt || !answers.length) continue;
    const at = Date.parse(finishedAt);
    remember(focus, focus, at);
    if (!["offensive", "defensive", "punishment", "accuracy"].includes(focus)) continue;
    for (const answer of answers) {
      if (answer.id.startsWith("game-")) {
        const signal = profile?.signals.find(item => item.focus === focus);
        const example = signal?.examples.find(item => item.id === answer.id);
        for (const kind of example?.motifs ?? []) remember(kind, focus, at);
      } else if (answer.id.startsWith("lib-")) {
        const puzzle = savedLibraryEntry(answer.id.slice(4));
        if (puzzle) for (const kind of puzzleMotifs(puzzle)) remember(kind, focus, at);
      } else {
        const entry = ratedExercise(focus, answer.id, answer.reviewOf);
        if (entry && lessons[entry.lessonId]) remember(lessons[entry.lessonId], focus, at);
      }
    }
  }
  return starts;
}

const day = 86_400_000;
function played(game?: GameDate) {
  if (game?.playedAt instanceof Date) return { at: game.playedAt.getTime() };
  const date = game?.metadata?.date;
  if (game?.source !== "pgn" || typeof date !== "string" || !/^\d{4}\.\d{2}\.\d{2}$/.test(date)) return;
  const iso = date.replaceAll(".", "-") + "T00:00:00.000Z";
  const at = Date.parse(iso);
  if (Number.isFinite(at) && new Date(at).toISOString() === iso) return { at, dayOnly: true };
}

function split(rows: Observation[], start?: Start) {
  if (!start) return { before: rows, after: [] };
  return {
    before: rows.filter(row => row.at + (row.dayOnly ? day - 1 : 0) < start.at),
    after: rows.filter(row => row.at > start.at),
  };
}

// Preserve the pre-training baseline even as the player adds hundreds of games.
// Each pattern has its own window, so unrelated games never push out a rare tactic.
export function addGame(evidence: GameEvidence, starts: TrainingStarts, id: string,
  game: GameDate | undefined, results: Map<Pattern, Result>) {
  const date = played(game);
  if (!date || !Number.isFinite(date.at) || date.at > Date.now()) return;
  for (const [key, result] of results) {
    const rows = (evidence[key] ?? []).filter(row => row.id !== id);
    rows.push({ ...result, id, ...date });
    rows.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
    const { before, after } = split(rows, starts[key]);
    evidence[key] = [...after.slice(0, comparisonWindow), ...before.slice(0, comparisonWindow)];
  }
}

// A deletion from a full window may need an older game from outside the cache.
export function removeGame(evidence: GameEvidence, starts: TrainingStarts, id: string) {
  for (const key of Object.keys(evidence) as Pattern[]) {
    const rows = evidence[key]!;
    const { before, after } = split(rows, starts[key]);
    if ([before, after].some(set => set.length === comparisonWindow && set.some(row => row.id === id))) return false;
    evidence[key] = rows.filter(row => row.id !== id);
  }
  return true;
}

function sample(rows: Observation[]): GameSample {
  const result: GameSample = { games: rows.length, missed: 0, opportunities: 0 };
  for (const row of rows) {
    result.missed += row.missed;
    result.opportunities += row.opportunities;
    if (row.score !== undefined) result.score = (result.score ?? 0) + row.score;
  }
  if (result.score !== undefined) result.score /= rows.length;
  return result;
}

function ready(set: GameSample) {
  return set.games >= minimumGames && (set.score !== undefined || set.opportunities >= minimumChances);
}

// Positive change always means better play, regardless of the metric.
function performance(set: Result) {
  return set.score ?? 100 - 100 * set.missed / set.opportunities;
}

function verdict(before: GameSample, after: GameSample, later: Observation[]): Pick<GameComparison, "status" | "gain" | "recent"> {
  if (!ready(before) || !ready(after)) return { status: "Gathering evidence" };
  const baseline = performance(before);
  const gain = Math.round((performance(after) - baseline) * 10) / 10;
  const recent = later.slice(0, minimumGames);
  const latest = performance(sample(recent));
  const improved = (rows: Observation[]) => {
    const last = rows.slice(0, minimumGames);
    return performance(sample(rows)) - baseline >= improvementThreshold &&
      performance(sample(last)) - baseline >= improvementThreshold &&
      last.filter(row => performance(row) > baseline).length >= 2;
  };

  // Compare distinct games. A single bad game with many tactics cannot signal a relapse.
  for (const n of [2, 3]) {
    const earlier = later.slice(n);
    const prior = sample(earlier);
    if (!ready(prior) || !improved(earlier)) continue;
    const target = performance(prior) - improvementThreshold;
    const last = later.slice(0, n);
    if (performance(sample(last)) <= target && last.filter(row => performance(row) <= target).length >= 2) {
      return { status: "Recurring", gain, recent: sample(last) };
    }
  }
  if (improved(later)) return { status: "Improving", gain };
  if (latest <= baseline - improvementThreshold && recent.filter(row => performance(row) < baseline).length >= 2) {
    return { status: "Needs practice", gain, recent: sample(recent) };
  }
  return { status: "Steady", gain };
}

export function gameComparisons(evidence: GameEvidence, starts: TrainingStarts): GameComparison[] {
  const reports: GameComparison[] = [];
  for (const key of [...focuses, ...Object.keys(MOTIF_LABELS) as TacticalMotif[]]) {
    const start = starts[key];
    if (!start) continue;
    const { before, after } = split(evidence[key] ?? [], start);
    const earlier = sample(before);
    const later = sample(after);
    reports.push({
      focus: start.focus, ...(key !== start.focus && { motif: key as TacticalMotif }),
      trainedAt: new Date(start.at).toISOString(), before: earlier, after: later,
      latestGameId: after[0]?.id, ...verdict(earlier, later, after),
    });
  }
  const order = ["Recurring", "Needs practice", "Improving", "Steady", "Gathering evidence"];
  return reports.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) ||
    Number(!!b.motif) - Number(!!a.motif) || b.after.games - a.after.games);
}
