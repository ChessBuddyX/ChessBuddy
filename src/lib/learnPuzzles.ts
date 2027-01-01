import type { Focus, Revision } from "./learnTraining";
import type { TrainingPuzzle } from "./woodpecker";
import type { Pick as TrainingPick } from "./trainingCatalog";
import type { TacticalMotif } from "@/types/game-review";

export type LibraryEntry = Pick<TrainingPuzzle, "id" | "themes" | "rating">;
export const libraryId = (id: string) => /^lib-[A-Za-z0-9]{5}$/.test(id);

// The puzzle library and game reviews use different names for some tactics.
const motifs: Record<string, TacticalMotif> = {
  fork: "fork", pin: "pin", skewer: "skewer", discoveredAttack: "discoveredAttack",
  deflection: "deflection", intermezzo: "zwischenzug", capturingDefender: "removingDefender",
};

export function puzzleMotifs(puzzle: LibraryEntry) {
  return puzzle.themes.map(tag => motifs[tag]).filter(Boolean);
}

const themes: Record<Focus, string[]> = {
  offensive: ["kingsideAttack", "queensideAttack", "sacrifice", "mate"],
  defensive: ["defensiveMove", "interference"],
  punishment: ["fork", "hangingPiece", "pin", "skewer", "trappedPiece", "deflection", "discoveredAttack"],
  accuracy: ["quietMove", "intermezzo", "attraction", "capturingDefender"],
  development: ["opening", "castling"],
  safety: ["exposedKing", "attackingF2F7", "backRankMate", "castling"],
  activity: ["clearance", "discoveredCheck", "xRayAttack", "trappedPiece", "discoveredAttack"],
  space: ["advancedPawn", "clearance", "zugzwang"],
  endgame: ["endgame", "promotion", "advancedPawn"],
};

export function matchesSkill(puzzle: LibraryEntry, focus: Focus) {
  return themes[focus].some(tag => puzzle.themes.includes(tag));
}

export function puzzlePick(puzzle: TrainingPuzzle): TrainingPick {
  const move = puzzle.solution[0];
  return {
    title: "Find the best continuation", concept: "Solve the full line.", label: "Library · " + puzzle.rating,
    level: ((puzzle.rating ?? 1000) - 900) / 150, puzzle, href: "/learn?tab=woodpecker",
    exercise: { id: "lib-" + puzzle.id, fen: puzzle.fen, move, lastMove: puzzle.lastMove ?? undefined,
      prompt: "What would you play?", hint: "Look at " + move.slice(0, 2) + ".", explanation: "" },
  };
}

export function reviewId(item: Revision) {
  return item.step % 2 && item.variation ? item.variation : item.exerciseId;
}

export function puzzleVariation(bank: readonly LibraryEntry[], focus: Focus, id: string, seen: Set<string>, previous?: string) {
  const source = bank.find(p => "lib-" + p.id === id);
  if (!source) return;
  const motif = themes[focus].find(tag => source.themes.includes(tag));
  let best: string | undefined;
  let cost = Infinity;
  for (const p of bank) {
    const key = "lib-" + p.id;
    if (key === id || key === previous || !matchesSkill(p, focus)) continue;
    const distance = Math.abs((source.rating ?? 1000) - (p.rating ?? 1000)) +
      (motif && !p.themes.includes(motif) ? 180 : 0) + (seen.has(key) ? 500 : 0);
    if (distance < cost) { best = key; cost = distance; }
  }
  return best;
}
