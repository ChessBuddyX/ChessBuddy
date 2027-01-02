import { Chess } from "chess.js";
import { focusNames, type Focus, type Revision, type SessionLength, type TrainingRound } from "@/lib/learnTraining";
import { matchesSkill, puzzleMotifs, puzzlePick } from "@/lib/learnPuzzles";
import { positionKey, type Pick } from "@/lib/trainingCatalog";
import { buildTraining, type TrainingSignal } from "./selection";

export type SessionPick = Pick & { focus: Focus; reason: string; review?: Revision };
type Answers = TrainingRound["answers"];

function distinct(item: Pick, used: Pick[]) {
  return !used.some(other => (other.reviewOf ?? other.exercise.id) === (item.reviewOf ?? item.exercise.id) ||
    positionKey(other.exercise) === positionKey(item.exercise));
}

// Real games have no calibrated puzzle grade. Use legal move count only as
// a tie-breaker between missed positions for the same skill.
function chooseGame(signal: TrainingSignal, examples: Pick[], used: Pick[]) {
  const target = Math.min(45, Math.max(10, 15 + ((signal.insight?.skill?.rating ?? 1000) - 900) / 35));
  return examples.filter(item => distinct(item, used)).map(item => ({
    item, distance: Math.abs(new Chess(item.exercise.fen).moves().length - target),
  })).sort((a, b) => a.distance - b.distance)[0]?.item;
}

export function buildSession(options: TrainingSignal[], completed: string[], rounds: TrainingRound[],
  length: SessionLength, selected: Focus | "mixed") {
  const mixed = selected === "mixed";
  const signals = mixed ? options : options.filter(o => o.focus === selected);
  const plans = signals.map(signal => buildTraining(signal, completed, rounds, length));
  const history = new Set(rounds.flatMap(round => round.answers.map(a => a.id)));
  const reviews: SessionPick[] = [];
  const due = plans.flatMap(({ signal, reviews: picks }) => picks.map(pick => {
    const review = signal.reviews!.find(item => item.exerciseId === pick.reviewOf)!;
    const reason = review.step % 2 && review.variation ? "A different board checks whether you can apply the idea again."
      : "This review is due because you needed help with the original position.";
    return { ...pick, review, reason, focus: signal.focus };
  })).sort((a, b) => a.review.dueAt.localeCompare(b.review.dueAt));
  for (const item of due) {
    if (distinct(item, reviews)) reviews.push(item);
    if (reviews.length >= (mixed ? Math.floor(length / 2) : length)) break;
  }

  // Keep room for a real game and a graded follow-up in the same skill.
  const concern = plans.find(p => p.signal.gamePriority === 1);
  const gamePlan = length - reviews.length >= 2 && plans.find(p =>
    p.eligibleGames.length && !p.signal.challenge && (!mixed || p.signal.gamePriority !== -1) &&
    (p === concern || (p.signal.insight?.status !== "Reassess" && (!concern || length - reviews.length > 2))));
  const game = gamePlan && chooseGame(gamePlan.signal, gamePlan.eligibleGames, reviews);
  const practice = [...plans].sort((a, b) => (b.signal.gamePriority ?? 0) - (a.signal.gamePriority ?? 0) ||
    Number(b.signal.insight?.status === "Weakness") - Number(a.signal.insight?.status === "Weakness"));
  const forced = concern ?? practice.find(p => p.signal.insight?.status === "Weakness" && p.signal.gamePriority !== -1);
  const stretch = plans.find(p => p.signal.challenge);

  function next(answers: Answers, used: SessionPick[]): SessionPick {
    const index = used.length;
    if (reviews[index]) return reviews[index];
    if (index === reviews.length && game && gamePlan) {
      return { ...game, focus: gamePlan.signal.focus,
        reason: "Your game review flagged this decision. Try it again before seeing what you played." };
    }
    const last = used.at(-1);
    const prior = answers.at(-1);
    const follow = last?.gameId || (prior && !prior.independent && !last?.review);
    const retry = last && follow && plans.find(p => p.signal.focus === last.focus);
    const end = index === length - 1;
    const missedSkill = forced && !used.some(item => item.focus === forced.signal.focus);
    const ranked = practice.slice().sort((a, b) => {
      const count = (focus: Focus) => used.filter(item => item.focus === focus).length;
      return count(a.signal.focus) - count(b.signal.focus);
    });
    const priority = retry || (missedSkill && forced) || (end && stretch) || ranked[0];
    const order = [priority, ...ranked.filter(p => p !== priority)];
    const harder = !!(prior?.independent && end);
    const puzzleSlot = (end || (index > 0 && (index + 1) % 3 === 0)) && (mixed || length > 3);
    const targetMotif = priority.signal.gamePriority === 1 && (missedSkill || last?.gameId) && priority.signal.motif;
    if (targetMotif) {
      const { signal } = priority;
      const pick = signal.puzzles?.filter(p => matchesSkill(p, signal.focus) && puzzleMotifs(p).includes(targetMotif) &&
        !signal.reserved?.has("lib-" + p.id)).map(puzzlePick).find(p => distinct(p, used));
      if (pick) return { ...pick, focus: signal.focus,
        reason: "This puzzle tests a tactic you’ve been missing again in recent games." };
    }
    if (puzzleSlot && !targetMotif && (!retry || last?.gameId && end)) {
      for (const { signal } of order) {
        if ((missedSkill || retry) && signal !== priority.signal) break;
        const target = (signal.insight?.skill?.rating ?? 1000) + (harder ? 100 : prior?.independent ? 0 : -100);
        const picks = (signal.puzzles ?? []).filter(p => matchesSkill(p, signal.focus) &&
          !signal.reserved?.has("lib-" + p.id)).map(puzzlePick).filter(p => distinct(p, used));
        const cost = (pick: Pick) => Math.abs(pick.puzzle!.rating! - target) + (history.has(pick.exercise.id) ? 350 : 0);
        const pick = picks.sort((a, b) => cost(a) - cost(b))[0];
        if (pick) return { ...pick, focus: signal.focus, reason: "This " + pick.puzzle!.rating +
          " puzzle tests " + focusNames[signal.focus].toLowerCase() + " near your " + target + " target." };
      }
    }
    const { signal } = priority;
    const same = last?.focus === signal.focus;
    const pick = priority.graded(same ? answers : [], used, harder && !retry);
    const rating = signal.insight?.skill?.rating;
    const reason = last?.gameId ? "Apply the same skill from your game to a different position."
      : retry ? "You needed help on the last board. Try another position in the same skill."
      : signal.gamePriority === 1 ? "Your recent games show a drop in this skill. Practise it again on a new board."
      : signal.gamePriority === -1 ? "Your game results have improved. Check that you can still apply the idea."
      : signal.insight?.status === "Weakness" ? "This is a practice priority. " + signal.insight.reason + "."
      : signal.insight?.status === "Reassess" ? "Recheck a strength after " + signal.insight.reason + "."
      : harder || signal.challenge ? "Test how well you can apply this skill in a challenge position."
      : same && prior?.independent ? "Your last solve was unaided. Build on it with a new position."
      : rating ? "This lesson matches your recent results and practice rating of " + rating + "."
      : "Build a starting rating for " + focusNames[signal.focus].toLowerCase() + " with this lesson.";
    return { ...pick, focus: signal.focus, reason };
  }
  const first = next([], []);
  const primary = plans.find(plan => plan.signal.focus === first.focus)!;
  return { first, reviews, next, length, mixed, lesson: primary.lesson, last: primary.last };
}

export type Session = ReturnType<typeof buildSession>;
