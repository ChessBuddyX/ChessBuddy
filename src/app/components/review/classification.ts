import type { MoveClassification } from "@/types/game-review";

export const palette: Record<MoveClassification, string> = {
  brilliant: "var(--quality-brilliant)", great: "var(--quality-great)",
  best: "var(--green)", good: "var(--quality-good)", book: "var(--purple)",
  inaccuracy: "var(--gold)", mistake: "var(--quality-mistake)", blunder: "var(--negative)",
};

export const meanings: Record<MoveClassification, string> = {
  brilliant: "Exceptional tactical move", great: "Strong, important move",
  best: "Engine’s first choice", good: "Sound alternative", book: "Known opening move",
  inaccuracy: "Small loss of expected score", mistake: "Significant loss of expected score",
  blunder: "Major loss of expected score",
};
