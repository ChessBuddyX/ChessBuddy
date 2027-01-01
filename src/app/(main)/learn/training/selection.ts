import { tracks, motifs, pool, positionKey, boardKey, type Pick } from "@/lib/trainingCatalog";
import { bySkill, focuses, type Focus, type Revision, type Signal, type TrainingData, type TrainingRound } from "@/lib/learnTraining";
import { activeReviews, scheduledBoard } from "@/lib/learnRevisions";
import { reviewId } from "@/lib/learnPuzzles";
import type { TrainingPuzzle } from "@/lib/woodpecker";
import { assessSkill, type SkillInsight } from "@/lib/skillInsights";
import { MOTIF_LABELS } from "@/types/game-review";

export function independent(round: TrainingRound) {
  return round.answers.filter(item => item.independent).length;
}

export function planOptions(data: TrainingData, completed: string[], now = Date.now()) {
  const options = [...data.signals];
  const skillRounds = data.rounds.flatMap(bySkill);
  const last = skillRounds.at(-1);
  // Rotate a mastered focus behind other signals until a new missed position turns up.
  if (last && independent(last) === last.answers.length) {
    const index = options.findIndex(option => option.focus === last.focus);
    const answered = new Set(data.rounds.flatMap(round => round.answers.filter(a => a.independent).map(a => a.id)));
    if (index >= 0 && options[index].examples.every(p => answered.has(p.id))) {
      options.push(...options.splice(index, 1));
    }
  }
  const starters: Focus[] = ["offensive", "defensive", "activity", "space", "safety", "endgame"];
  const inProgress = starters.filter(focus => tracks[focus].some(id => completed.includes(id + "-1") && !completed.includes(id + "-5")));
  const fallback = [...(last && independent(last) < last.answers.length / 2 ? [last.focus] : []), ...inProgress, ...starters, ...focuses];
  for (const focus of fallback) {
    if (options.some(option => option.focus === focus)) continue;
    const previous = skillRounds.findLast(round => round.focus === focus);
    const evidence = previous ? independent(previous) + "/" + previous.answers.length + " unaided last round"
      : inProgress.includes(focus) ? "Continue a lesson" : "Suggested practice";
    options.push({ focus, evidence, games: 0, examples: [] });
  }
  const scheduled = activeReviews(data.revisions ?? []);
  const reserved = new Set(scheduled.flatMap(item => [boardKey(item.exerciseId), boardKey(reviewId(item))]));
  const ranked = options.map(option => {
    const reviews = scheduled.filter(r => r.focus === option.focus && Date.parse(r.dueAt) <= now);
    const insight = assessSkill(data, option.focus, now);
    const { status, reason } = insight;
    const comparisons = data.verification?.filter(report => report.focus === option.focus) ?? [];
    const concern = comparisons.find(report => report.status === "Recurring" || report.status === "Needs practice");
    const improved = comparisons.find(report => report.status === "Improving");
    const gamePriority = concern ? 1 : improved ? -1 : 0;
    const motif = concern?.motif ?? option.motif;
    const pattern = concern?.motif ? MOTIF_LABELS[concern.motif] + " · " : "";
    const evidence = reviews.length ? reviews.length + (reviews.length === 1 ? " review due" : " reviews due")
      : concern ? pattern + (concern.status === "Recurring" ? "Slipped again in recent games" : "Needs work in recent games")
      : status === "Reassess" ? "Reassess · " + reason
      : improved ? (improved.motif ? MOTIF_LABELS[improved.motif] + " · " : "") + "Improving in games"
      : status === "Weakness" ? option.motif ? option.evidence : reason
      : status === "Strength" ? "Strength · " + reason : option.evidence;
    const examples = concern?.motif ? option.examples.filter(item => item.motifs?.includes(concern.motif!)) : option.examples;
    return { ...option, motif, examples, evidence, gamePriority, insight, challenge: false, reviews, reserved, puzzles: data.puzzles };
  });
  // Leave room for the most overdue reassessment and a rotating challenge,
  // even when more than three skills need work.
  const due = ranked.filter(item => item.insight.status === "Reassess" && item.gamePriority <= 0)
    .sort((a, b) => b.insight.elapsed - a.insight.elapsed)[0];
  const strengths = ranked.filter(item => item.insight.status === "Strength" && !item.reviews.length && item.gamePriority === 0)
    .sort((a, b) => focuses.indexOf(a.focus) - focuses.indexOf(b.focus));
  const count = data.practice?.rounds ?? 0;
  if (strengths.length && count % 4 === 3) {
    const pick = strengths[Math.floor(count / 4) % strengths.length];
    pick.challenge = true;
    pick.evidence = "Strength challenge · Try a harder set";
  }
  const priority = (item: typeof ranked[number]) => item.gamePriority > 0 ? 4 : item === due ? 3
    : item.gamePriority < 0 ? -2 : item.challenge ? 2
    : item.insight.status === "Weakness" ? 1 + Math.min(.99, item.insight.priority)
    : item.insight.status === "Strength" ? -1 : 0;
  return ranked.sort((a, b) => {
    if (a.reviews.length && b.reviews.length) return a.reviews[0].dueAt.localeCompare(b.reviews[0].dueAt);
    if (a.reviews.length || b.reviews.length) return a.reviews.length ? -1 : 1;
    return priority(b) - priority(a);
  });
}

export type TrainingSignal = Signal & {
  insight?: SkillInsight; challenge?: boolean; reviews?: Revision[]; reserved?: Set<string | undefined>;
  puzzles?: TrainingPuzzle[]; gamePriority?: number;
};

export function buildTraining(signal: TrainingSignal, completed: string[], rounds: TrainingRound[], length = 3) {
  const { focus, motif } = signal;
  const ids = [...new Set([...(motif ? [motifs[motif]] : []), ...tracks[focus]])];
  const choices = ids.flatMap(id => pool.filter(p => p.lessonId === id));
  const history = rounds.flatMap(bySkill).filter(item => item.focus === focus);
  const last = history.at(-1);
  const previous = rounds.flatMap(item => item.answers);
  const done = new Set(completed);
  const passed = choices.filter(p => done.has(p.exercise.id));
  const baseline = Math.max(0, ...passed.map(p => Math.floor(p.level)));
  const adjustment = history.slice(-4).reduce((sum, round) =>
    sum + (independent(round) === round.answers.length ? 1 : independent(round) < round.answers.length / 2 ? -1 : 0), 0);
  const challenge = signal.challenge;
  const reassess = signal.insight?.status === "Reassess" && signal.gamePriority !== 1;
  const rating = signal.insight?.skill?.rating;
  const estimated = rating === undefined ? baseline : (rating - 900) / 150;
  const normal = Math.min(6, Math.max(0, rating === undefined || challenge ? baseline + adjustment
    : Math.max(baseline, estimated) + Math.max(-1, Math.min(1, adjustment * .5))));
  const level = challenge ? Math.min(6.5, normal + 1)
    : reassess ? Math.max(normal, Math.round(((signal.insight?.skill?.rating ?? 1000) - 900) / 150)) : normal;
  const recent = (pick: Pick) => previous.findLastIndex(item => item.id === pick.exercise.id ||
    (!pick.gameId && boardKey(item.id) === boardKey(pick.exercise.id)));
  const study = choices.filter(p => p.exercise.strategy?.stage !== "Test");
  const targetLesson = signal.gamePriority === 1 && motif ? motifs[motif] : undefined;
  const lesson = study.find(p => p.lessonId === targetLesson)
    ?? study.find(p => p.style && done.has(p.exercise.id) && !done.has(p.lessonId + "-5"))
    ?? study.find(p => !done.has(p.exercise.id)) ?? study[0];
  const examples = signal.examples.map((exercise): Pick => ({
    title: "Your game · Move " + exercise.moveNumber, concept: "Choose the strongest continuation before checking what you played.",
    level, exercise, label: "Game review", gameId: exercise.sourceGameId,
    href: "/games/" + exercise.sourceGameId + "/review",
  }));
  const eligibleGames = examples.filter(p => {
    if (previous[recent(p)]?.independent) return false;
    const prior = history.findLast(r => r.answers.some(a => a.id === p.exercise.id));
    const followUp = prior?.answers[prior.answers.findIndex(a => a.id === p.exercise.id) + 1];
    return !followUp || !signal.reserved?.has(boardKey(followUp.id));
  });
  const reviews: Pick[] = [];
  for (const item of signal.reviews ?? []) {
    const pick = scheduledBoard(item, signal.puzzles);
    if (!pick || reviews.some(p => p.exercise.id === pick.exercise.id || positionKey(p.exercise) === positionKey(pick.exercise))) continue;
    reviews.push(pick);
    if (reviews.length === length) break;
  }

  function next(answers: TrainingRound["answers"], used: Pick[]) {
    if (reviews[used.length]) return reviews[used.length];
    if (!used.length && eligibleGames.length && !challenge && !reassess) return eligibleGames[0];
    return graded(answers, used);
  }

  function graded(answers: TrainingRound["answers"], used: Pick[], stretch = false) {
    const prior = answers.at(-1);
    const target = stretch ? level + .75
      : prior ? Math.max(0, used.at(-1)!.level + (prior.independent ? .5 : -1)) : level;
    const distinct = choices.filter(p => !used.some(other => other.reviewOf === p.exercise.id ||
      other.exercise.id === p.exercise.id || positionKey(other.exercise) === positionKey(p.exercise)));
    // Reserve scheduled boards across skills. If the entire lesson pool is
    // scheduled, allow ordinary practice without awarding early recall credit.
    const unreserved = distinct.filter(p => !signal.reserved?.has(boardKey(p.exercise.id)));
    const available = unreserved.length ? unreserved : distinct;
    if (targetLesson && !used.some(item => item.lessonId === targetLesson)) {
      const targeted = available.find(p => p.lessonId === targetLesson && recent(p) < 0)
        ?? available.find(p => p.lessonId === targetLesson);
      if (targeted) return targeted;
    }
    function cost(p: Pick) {
      const index = recent(p);
      const review = previous[index];
      const test = p.exercise.strategy?.stage === "Test";
      const repeat = review?.independent ? Math.max(0, 5 - (previous.length - index)) : review ? -1 : 0;
      return Math.abs(p.level - target) + repeat + (done.has(p.exercise.id) ? 1 : 0) +
        (prior && !prior.independent && test ? 3 : 0) +
        (!challenge && !reassess && motif && (!used.length || used.at(-1)?.gameId) && p.lessonId === motifs[motif] && !review ? -3 : 0);
    }
    // Keep guided retries, but include a fresh board when building confidence.
    const fresh = signal.insight?.confidence === "Low" && used.length <= 1 && !motif && !stretch
      ? available.filter(p => recent(p) < 0 && Math.abs(p.level - target) <= 1 &&
        (!prior || prior.independent || p.exercise.strategy?.stage !== "Test")) : [];
    const harder = challenge && !used.length ? available.filter(p => p.level > normal) : [];
    return (harder.length ? harder : fresh.length ? fresh : available).sort((a, b) => cost(a) - cost(b))[0];
  }
  return { signal, lesson: reviews[0]?.puzzle ? lesson : reviews[0] ?? lesson, reviews, last, next,
    first: next([], []), eligibleGames, graded, level };
}

export type Plan = ReturnType<typeof buildTraining>;
