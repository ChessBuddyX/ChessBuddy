import { ratedExercise } from "./trainingCatalog";
import { bySkill, type Ratings, type TrainingRound } from "./learnTraining";
import { libraryId, matchesSkill, type LibraryEntry } from "./learnPuzzles";

export const ratingWindow = 24;
const initialRating = 1000;

type Answer = TrainingRound["answers"][number];

// Losing less for a hint than a reveal keeps guidance useful without letting
// assisted completions earn points on a hard position.
function penalty(answer: Answer) {
  if (answer.hint === 2) return 1;
  if (answer.mistakes) return Math.min(1, .7 + .15 * (answer.mistakes - 1) + (answer.hint ? .15 : 0));
  return answer.hint === 1 ? .45 : .7; // Older records only distinguish assisted solves.
}

export function rateRounds(rounds: TrainingRound[], previous: Ratings = {}, bank: readonly LibraryEntry[] = []): Ratings {
  const ratings = { ...previous };
  for (const { id, focus, finishedAt, answers } of rounds.flatMap(bySkill)) {
    const skill = ratings[focus];
    const before = skill?.rating ?? initialRating;
    const history = skill?.history ?? [];
    const positions = skill?.positions ?? [];
    const played = new Set<string>();
    let independent = 0;
    let change = 0;
    for (const answer of answers) {
      // Game replays and retired exercises have no reliable difficulty grade.
      const puzzle = libraryId(answer.id) && bank.find(p => p.id === answer.id.slice(4) && matchesSkill(p, focus));
      const entry = puzzle && puzzle.rating ? { position: answer.id, level: (puzzle.rating - 900) / 150 }
        : ratedExercise(focus, answer.id, answer.reviewOf);
      if (!entry || played.has(entry.position)) continue;
      played.add(entry.position);
      const difficulty = 900 + 150 * entry.level;
      const expected = 1 / (1 + 10 ** ((difficulty - before) / 400));
      const weight = positions.slice(-6).includes(entry.position) ? .25 : 1;
      const k = history.length < 3 ? 36 : 20;
      change += weight * k * (answer.independent ? 1 - expected : -expected * penalty(answer));
      if (answer.independent) independent++;
    }
    if (!played.size) continue;
    // A long session should not move a provisional estimate by hundreds of points.
    const rating = Math.max(100, Math.round(before + change * Math.min(1, 3 / played.size)));
    const snapshot = { roundId: id, before, rating, positions: played.size, independent, ...(finishedAt && { finishedAt }) };
    ratings[focus] = {
      rating, history: [...history, snapshot].slice(-ratingWindow),
      positions: [...positions, ...played].slice(-ratingWindow),
    };
  }
  return ratings;
}
