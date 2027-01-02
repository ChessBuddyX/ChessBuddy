import { connectDB } from "@/backend/lib/mongodb";
import { trainingData } from "@/backend/lib/training/skillProfile";
import { focuses, focusNames, type Focus, type TrainingData } from "@/lib/learnTraining";
import { mastery, masteryProgress, milestones } from "@/lib/trainingProgress";
import { MOTIF_LABELS } from "@/types/game-review";

export function progressSummary(data: TrainingData, focus?: Focus, now = Date.now()) {
  const counts = focus ? data.practice.byFocus[focus] : data.practice;
  const rating = focus && data.ratings?.[focus];
  const recent = rating?.history.slice(-4) ?? [];
  const due = data.revisions?.filter(item => (!focus || item.focus === focus) && Date.parse(item.dueAt) <= now).length ?? 0;
  const comparison = data.verification?.find(row => (!focus || row.focus === focus) && row.gain !== undefined);
  const label = focus ? focusNames[focus] : "Personal Training";
  const earned = milestones(data).filter(item => item.value >= item.goal &&
    (!focus || ("focus" in item && item.focus === focus))).map(item => item.title);
  const mastered = focus && mastery(data.ratings, data.mastered).includes(focus);
  const facts = {
    training: label, completedRounds: counts?.rounds ?? 0, positions: counts?.positions ?? 0,
    unaided: counts?.independent ?? 0, dueReviews: due, earnedPracticeMilestones: earned,
    practiceRating: rating?.rating, recentRatedRounds: recent.length || undefined,
    ratingChange: rating && recent.length ? rating.rating - recent[0].before : undefined,
    practiceMastery: focus ? { ...masteryProgress(rating), earned: mastered } : undefined,
    gameComparison: comparison && {
      pattern: comparison.motif ? MOTIF_LABELS[comparison.motif] : focusNames[comparison.focus],
      status: comparison.status, before: comparison.before, after: comparison.after, recent: comparison.recent,
      improvement: comparison.gain, unit: comparison.after.score === undefined ? "percentage points fewer misses" : "score points",
    },
  };
  const result = counts?.positions
    ? "You solved " + counts.independent + " of " + counts.positions + " positions unaided in " + label + "."
    : "You haven’t completed a round in " + label + " yet.";
  const game = facts.gameComparison;
  const evidence = game ? " Your " + game.pattern.toLowerCase() + " results are marked “" + game.status + "” in reviewed games."
    : " There isn’t enough game evidence yet to confirm a change.";
  const advice = due ? " Start with your " + due + (due === 1 ? " due review." : " due reviews.")
    : " Try a three-position round " + (counts?.positions ? "without hints." : "to get started.");
  const praise = mastered ? " Well done on earning practice mastery!" : "";
  return { facts, fallback: result + praise + evidence + advice };
}

export async function trainingProgress(userId: string, text: string, selected?: Focus) {
  await connectDB();
  const focus = selected ?? focuses.find(key => text.includes(focusNames[key].toLowerCase()));
  return progressSummary(await trainingData(userId), focus);
}
