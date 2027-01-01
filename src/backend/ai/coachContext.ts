import { connectDB } from "@/backend/lib/mongodb";
import { dashboard } from "@/backend/lib/training/dashboard";
import type { Insights, Period } from "@/backend/lib/training/insights";
import { LEVEL_SIZE } from "@/backend/lib/training/personal";
import Game from "@/backend/models/Game";
import Progress from "@/backend/models/UserPuzzleProgress";
import User from "@/backend/models/User";
import { MOTIF_LABELS } from "@/types/game-review";
import { normalizeQuestion, reportReply, shortRequest } from "./coachAnswers";

type Message = { role: "user" | "assistant"; content: string };
type Context = { answer: string } | { facts: Record<string, unknown>; history: Message[] };

function periodsIn(text: string): Period[] {
  return ([9, 30, 90] as const).filter(days => new RegExp(`\\b${days} ?d(?:ays?)?\\b`).test(text));
}

async function puzzleFacts(userId: string, topic: string) {
  const rating = /\brating\b/.test(topic);
  const totals = !rating || /\b(solved|attempted|progress|total)\b/.test(topic);
  const journey = /\b(journey|houses?|practice)\b/.test(topic);
  const fields = [
    rating && "puzzleRating practiceQueue.rated practiceQueue.completedPuzzleIds",
    totals && "totalSolved totalAttempted dailyCompletions.dateKey",
    journey && "journey practiceQueue.batchNumber",
  ].filter(Boolean).join(" ");
  const progress = await Progress.findOne({ userId }).select(fields).lean();
  const queue = progress?.practiceQueue;
  return {
    ...(rating && {
      puzzleRating: progress?.puzzleRating ?? 300,
      ratingRule: `Rating starts at 300 and rises by 100 on completing all ${LEVEL_SIZE} houses of a rated practice level.`,
      completedInRatedLevel: queue?.rated ? queue.completedPuzzleIds.length : undefined,
    }),
    ...(totals && {
      totalSolved: progress?.totalSolved ?? 0,
      totalAttempted: progress?.totalAttempted ?? 0,
      dailyPuzzlesCompleted: progress?.dailyCompletions?.length ?? 0,
    }),
    ...(journey && {
      journeys: progress?.journey?.map(j => ({ name: j.journeyId, status: j.status, solved: j.completedPuzzleIds.length })),
      practiceBatch: queue?.batchNumber,
    }),
  };
}

// Select evidence by subject. A request for more detail about one skill
// should never expand into an account-wide report.
function subjects(text: string) {
  return {
    accuracy: /\baccuracy\b/.test(text),
    errors: /\b(mistakes?|errors?|inaccuracies|blunders?)\b/.test(text),
    results: /\b(wins?|won|losses|lost|lose|losing|draws?|results?|conversion)\b/.test(text),
    sides: /\b(white|black|colou?r|side)\b/.test(text),
    skills: /\b(skills?|king safety|development|space control|piece activity|mobility|coordination|outposts?)\b/.test(text),
    phase: /\b(phases?|middlegames?|endgames?)\b/.test(text),
    opening: /\bopenings?\b/.test(text),
    clock: /\b(clock|time pressure|time trouble|low on time)\b/.test(text),
    tactics: /\b(tactic\w*|motifs?|patterns?|miss\w*)\b/.test(text) ||
      Object.values(MOTIF_LABELS).some(label => text.includes(label.toLowerCase())),
  };
}

function missedExamples(report: Insights, gameId?: string) {
  return report.tactics.flatMap(t => t.events.filter(e => e.missed && (!gameId || e.gameId === gameId))
    .slice(0, 2).map(({ move, color, played, best, motifs, allowed }) =>
      ({ type: t.type, move, color, played, best, motifs, allowed }))).slice(0, 5);
}

function reportFacts(r: Insights, topic: string, focus: ReturnType<typeof subjects>) {
  const overview = !Object.values(focus).some(Boolean);
  const compare = /\b(trend|prior|previous|change\w*|improved|progress|am i improving|getting better|getting worse)\b|improving$/.test(topic);
  const namedSkills = r.skills.filter(s => topic.includes(s.label.toLowerCase()));
  const namedPhases = r.phases.filter(p => topic.includes(p.name));
  return {
    days: r.days, reviewedGames: r.games,
    ...((overview || focus.accuracy) && { accuracy: r.accuracy }),
    ...((overview || focus.errors) && { counts: r.counts, moves: r.moves }),
    ...((overview || focus.results) && { results: r.results }),
    ...(focus.results && { conversion: r.conversion }),
    ...(focus.sides && { bySide: r.bySide }),
    ...(compare && overview && { previousPeriod: r.prior, accuracyChange: r.delta }),
    ...(compare && focus.accuracy && { previousAccuracy: r.prior.accuracy, accuracyChange: r.delta }),
    ...(compare && focus.tactics && { previousTacticalSuccess: r.prior.tactics }),
    ...(compare && (focus.skills || focus.phase || focus.opening) && {
      previousScores: r.prior.radar.filter(s => topic.includes(s.label.toLowerCase())),
    }),
    ...((overview || focus.skills) && { skills: namedSkills.length ? namedSkills : r.skills }),
    ...((overview || focus.phase || focus.errors) && {
      phases: (namedPhases.length ? namedPhases : r.phases)
        .map(({ name, accuracy, errors, moves }) => ({ name, accuracy, errors, moves })),
    }),
    ...(focus.clock && { clockPressure: r.pressure }),
    ...(focus.opening && {
      openingAccuracy: r.phases.find(p => p.name === "opening")?.accuracy,
      openings: r.openings.slice(0, 8).map(({ name, games, accuracy, errors }) => ({ name, games, accuracy, errors })),
    }),
    ...((overview || focus.tactics) && {
      tacticalSuccessPercent: r.indicators.tactics, opportunities: r.opportunities, missed: r.missed,
      tactics: r.tactics.map(({ type, total, missed }) => ({ type, total, missed })),
      patterns: r.patterns,
    }),
    ...(focus.tactics && { missedExamples: missedExamples(r) }),
  };
}

export async function coachContext(userId: string, text: string, history: Message[], gameId?: string): Promise<Context> {
  // A new topic should not inherit a previous answer's stats or instructions.
  const periodOnly = /^(?:(?:what|how) about |and )?(?:(?:the )?(?:last|past) )?(?:9|30|90) ?d(?:ays?)?$/.test(text);
  const followUp = periodOnly || /^(?:and|but|what about|how about|explain more|go on|more)\b|^(?:why|how|yes|no)$|\b(it|that|those|them|these|again)\b/.test(text);
  const previous = followUp ? history.slice().reverse().find(m => m.role === "user") : undefined;
  const priorText = previous ? normalizeQuestion(previous.content) : "";
  const newSubject = Object.values(subjects(text)).some(Boolean) ||
    /\b(my (?:name|username|rating)|puzzles?|streak|saved games)\b/.test(text);
  const inherit = previous && !newSubject;
  const topic = inherit ? priorText + " " + text : text;
  const facts: Record<string, unknown> = {};
  const context = { facts, history: inherit ? history.slice(-2) : [] };
  // Chess definitions, app navigation and unrelated conversation need no player records.
  if (/\b(import|upload|signup|login|sign in|navigate)\b/.test(text) ||
      (/^(?:what is|whats|define|what does|how does)\b/.test(text) && !/\b(my|i|this game|that|it)\b/.test(text))) return context;

  const name = /\b(my (?:user ?name|name)|who am i)\b/.test(topic);
  const personal = /\b(my|me|i|mine|this game|last game|recent games)\b/.test(topic) || !!previous;
  const puzzles = /\b(puzzles?|rating|journey|houses?|solved|attempted)\b/.test(topic) && (personal || followUp);
  const focus = subjects(topic);
  const specific = Object.values(focus).some(Boolean);
  const review = /\b(games?|moves?|reviews?|performance|weak\w*|strengths?|dashboard)\b/.test(topic);
  const activity = /\b(activity|streak|today|yesterday)\b/.test(topic) && !/\bpiece activity\b/.test(topic);
  const training = /\b(training|practice|train|due|houses?)\b/.test(topic);
  const coaching = /\b(tips|advice|improv\w*|better|stats|report|progress|how am i doing)\b/.test(topic);
  const needsReport = ((specific || review || activity) && (personal || topic.split(" ").length <= 3))
    || training || (coaching && !puzzles);
  if (!needsReport && !puzzles && !name) return context;

  await connectDB();
  if (/\bsaved games\b/.test(topic)) facts.savedGames = await Game.countDocuments({ userId });
  if (puzzles) Object.assign(facts, await puzzleFacts(userId, topic));
  if (!needsReport) {
    if (name) facts.username = (await User.findById(userId).select("username").lean())?.username;
    return context;
  }
  const data = await dashboard(userId);
  const periods = periodsIn(text);
  if (!periods.length) periods.push(...periodsIn(priorText));
  if (!periods.length) periods.push(data.windows[30].games ? 30 : 90);
  const report = data.windows[periods[0]];
  const answer = reportReply(shortRequest(periodOnly ? priorText : text), report);
  if (answer) return { answer };

  if (name) facts.username = data.username;
  if (!specific && (training || coaching)) {
    facts.training = data.training.map(({ name, reason }) => ({ name, reason }));
  }
  if (/\b(due|houses?|personal puzzles|revisit)\b/.test(topic)) {
    facts.due = data.due;
    facts.pendingPersonal = data.pending;
    facts.nextHouse = data.nextHouse;
    facts.personalSolved = report.personalSolved;
    facts.firstTryWithoutHints = report.firstTry;
  }
  if (activity) facts.activity = data.activity.slice(-report.days);
  const thisGame = /\bthis (game|review)\b/.test(topic);
  const recent = /\b(last|recent|latest) (game|review)s?\b/.test(topic);
  if (thisGame) {
    const current = data.recent.find(g => g.id === gameId);
    if (!current) return { answer: "I couldn’t find a recent review for this game." };
    if (current.side === "study") return { answer: "This game is marked Study only. It counts toward your Activity Map and streak. Your performance and weaknesses stay unchanged." };
    facts.currentReview = { day: current.day, side: current.side, opening: current.opening, accuracy: current.accuracy };
    if (focus.tactics || focus.errors) facts.missedExamples = missedExamples(data.windows[90], current.id);
  }
  if (recent) {
    const count = /\b(games|reviews)\b/.test(topic) ? 8 : 1;
    facts.recentReviews = data.recent.filter(g => g.side !== "study").slice(0, count).map(({ id, day, side, opening, accuracy }) => ({
      day, side, opening, accuracy,
      ...((focus.tactics || focus.errors) && { missedExamples: missedExamples(data.windows[90], id) }),
    }));
  }
  if ((!thisGame && !recent || /\b(overall|compare|average)\b/.test(topic)) &&
      (specific || review || (!activity && !training))) {
    facts.reports = periods.map(days => reportFacts(data.windows[days], topic, focus));
  }
  return context;
}
