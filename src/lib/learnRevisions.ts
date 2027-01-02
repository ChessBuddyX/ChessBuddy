import type { Revision, TrainingRound } from "./learnTraining";
import { afterMiss, afterRecall, DAYS } from "./repetition";
import { boardKey, nextVariation, ratedExercise, reviewBoard } from "./trainingCatalog";
import { libraryId, puzzlePick, puzzleVariation, reviewId, type LibraryEntry } from "./learnPuzzles";
import type { TrainingPuzzle } from "./woodpecker";

export const activeReviews = (items: Revision[]) => items.filter(r => r.dueAt &&
  (libraryId(r.exerciseId) || ratedExercise(r.focus, r.exerciseId)))
  .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.exerciseId.localeCompare(b.exerciseId));

export function scheduledBoard(item: Revision, puzzles: TrainingPuzzle[] = []) {
  const library = libraryId(item.exerciseId);
  const puzzle = library && puzzles.find(p => "lib-" + p.id === reviewId(item));
  const pick = puzzle ? puzzlePick(puzzle) : reviewBoard(item.exerciseId, item.step, item.variation);
  if (!pick) return;
  // A study prompt often names the exact piece and square. Keep explanations
  // and the optional hint, but leave the decision to the player on recall.
  const exercise = { ...pick.exercise, prompt: "What would you play here?" };
  return { ...pick, exercise, reviewOf: item.exerciseId, reviewRound: item.lastRound,
    concept: "Try to find the move without a hint." };
}

// Replaying the bounded history also handles upgrades and interrupted writes.
// A per-exercise sequence number makes each application idempotent, including
// the final recall. Undated legacy results cannot supply a reliable deadline.
export function reconcileReviews(stored: Revision[], rounds: TrainingRound[], total: number, processed = 0,
  bank: readonly LibraryEntry[] = []) {
  const entries = new Map(stored.map(item => [item.exerciseId, item]));
  const seen = new Set(stored.flatMap(r => [r.exerciseId, reviewId(r)]));
  for (const [index, round] of rounds.entries()) {
    const lastRound = total - rounds.length + index + 1;
    const { answers, finishedAt } = round;
    for (const answer of answers) {
      const key = boardKey(answer.id);
      if (key) seen.add(key);
    }
    if (lastRound <= processed || !finishedAt) continue;
    const now = new Date(finishedAt);
    const gameMiss = answers.find(a => a.id.startsWith("game-") && !a.independent);
    // A replay may disappear on reanalysis or deletion. Keep its follow-up drill
    // as the review target without retaining a private game position.
    const followUp = gameMiss && answers.slice(answers.indexOf(gameMiss) + 1).find(a =>
      !a.reviewOf && (a.focus ?? round.focus) === (gameMiss.focus ?? round.focus));
    for (const answer of answers) {
      const focus = answer.focus ?? round.focus;
      const exerciseId = answer.reviewOf ?? answer.id;
      const library = libraryId(exerciseId);
      if (!library && !ratedExercise(focus, exerciseId)) continue;
      const old = entries.get(exerciseId);
      if (old && old.lastRound >= lastRound) continue;
      const recall = old?.dueAt && old.focus === focus && Date.parse(old.dueAt) <= now.getTime() &&
        (answer.reviewRound === undefined || old.lastRound === answer.reviewRound) && reviewId(old) === answer.id;
      // An older tab may finish a review after another tab has already moved it on.
      if (answer.reviewOf && !recall) continue;
      const missed = !answer.independent || answer === followUp;
      if (!missed && !recall) continue;
      const next = missed ? afterMiss(now) : afterRecall({
        missedAt: new Date(old!.missedAt), dueAt: new Date(old!.dueAt), step: old!.step,
      }, now);
      const previous = next?.step === 3 ? old?.variation : undefined;
      const variation = next && (next.step === 1 || next.step === 3)
        ? library ? puzzleVariation(bank, focus, exerciseId, seen, previous)
          : nextVariation(exerciseId, next.step, seen, previous)
        : next?.step === 2 ? old?.variation : undefined;
      if (variation) seen.add(boardKey(variation)!);
      entries.set(exerciseId, {
        exerciseId, focus, lastRound, variation,
        step: next?.step ?? DAYS.length,
        missedAt: (next?.missedAt ?? now).toISOString(),
        dueAt: next?.dueAt.toISOString() ?? "",
      });
    }
  }
  return Array.from(entries.values());
}
