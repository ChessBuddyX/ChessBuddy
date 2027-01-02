import { practicePuzzle } from "@/lib/tactics";
import type { TrainingPuzzle } from "@/lib/woodpecker";
import beginner from "./woodpecker/beginner.json";
import intermediate from "./woodpecker/intermediate.json";
import advanced from "./woodpecker/advanced.json";
import expert from "./woodpecker/expert.json";
import retired from "./retired/woodpecker.json";
import village from "./village.json";

// Imported only by route handlers. Compute the post-setup board lazily for
// the visible preview page or the IDs a player has actually selected.
function entry(row: typeof beginner[number], source: "library" | "practice") {
  const themes = row.themes.split(" ");
  let puzzle: TrainingPuzzle | undefined;
  return {
    id: row.id, rating: row.rating, themes,
    resolve: () => puzzle ??= { ...practicePuzzle(row), id: row.id, source, themes, rating: row.rating },
  };
}

export const library = [...beginner, ...intermediate, ...advanced, ...expert].map(row => entry(row, "library"));
export const practice = village.map(row => entry(row, "practice"));
export const libraryById = new Map(library.map(item => [item.id, item]));
export const practiceById = new Map(practice.map(item => [item.id, item]));

// Older sets and scheduled reviews store IDs. Keep retired entries out of new selections.
const retiredById = new Map(retired.map(row => [row.id, entry(row, "library")]));
export function savedLibraryEntry(id: string) {
  return libraryById.get(id) ?? retiredById.get(id);
}

// The guest sampler and first eight warm-up positions are from the new bank.
const sample = [
  "2UcaU", "2UcUF", "2TyP5", "2UVOu", "2UJqg", "2UV89", "2Of1q", "2U2Bk",
  "2UX0t", "2QuiN", "2OQKB", "2PlsC", "2R4ZN", "2UVB8", "2UVg8", "2TQb2",
];
export const starter = { ids: sample.slice(0, 8), fen: libraryById.get(sample[0])!.resolve().fen };

export function guestPack() {
  return sample.map(id => libraryById.get(id)!.resolve());
}
