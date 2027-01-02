import { library, libraryById } from "@/backend/lib/puzzles/woodpecker";
import { focuses, type PracticeData } from "@/lib/learnTraining";
import { libraryId, matchesSkill, puzzleMotifs, reviewId } from "@/lib/learnPuzzles";

const bySkill = new Map(focuses.map(focus => [focus, library.filter(p => matchesSkill(p, focus))]));

// Send only a small set of candidates and enough scheduled puzzles to fill
// the next session per skill. All 5,000 solutions stay in the server catalog.
export function sessionPuzzles(data: PracticeData) {
  const seen = new Set(data.rounds.flatMap(r => r.answers.map(a => a.id)));
  const chosen = new Set<string>();
  for (const item of data.revisions ?? []) {
    seen.add(item.exerciseId);
    seen.add(reviewId(item));
  }
  for (const focus of focuses) {
    const reviews = data.revisions?.filter(r => r.focus === focus && libraryId(r.exerciseId)) ?? [];
    for (const item of reviews.slice(0, 10)) chosen.add(reviewId(item).slice(4));
    const rating = data.ratings?.[focus]?.rating ?? 1000;
    const candidates = bySkill.get(focus)!;
    const motif = data.verification?.find(item => item.focus === focus && item.motif &&
      (item.status === "Recurring" || item.status === "Needs practice"))?.motif;
    for (const target of [rating, rating + 120, rating - 120]) {
      let best = "";
      let distance = Infinity;
      for (const p of candidates) {
        if (chosen.has(p.id) || seen.has("lib-" + p.id)) continue;
        // Reserve one slot for the returning tactic, keeping the normal payload size.
        const matching = target === rating && motif && puzzleMotifs(p).includes(motif);
        const diff = Math.abs(p.rating - target) - (matching ? 400 : 0);
        if (diff < distance) { best = p.id; distance = diff; }
      }
      if (best) chosen.add(best);
    }
  }
  return Array.from(chosen).flatMap(id => libraryById.get(id)?.resolve() ?? []);
}
