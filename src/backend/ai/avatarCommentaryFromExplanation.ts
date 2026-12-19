
import type { moveExplanationSchema } from
  "@/backend/ai/validation/moveExplanation-validation";

import type { z } from "zod";

type MoveExplanation = z.infer<typeof moveExplanationSchema>;

type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export type AvatarEmotion =
  | "excited"
  | "impressed"
  | "happy"
  | "calm"
  | "concerned"
  | "disappointed"
  | "shocked";

export interface AvatarCommentary {
  commentary: string;
  emotion: AvatarEmotion;
}

const EMOTION_BY_CLASSIFICATION: Record<
  Classification,
  AvatarEmotion
> = {
  brilliant: "excited",
  great: "impressed",
  best: "impressed",
  good: "happy",
  book: "calm",
  inaccuracy: "concerned",
  mistake: "disappointed",
  blunder: "shocked",
};

export function createAvatarCommentary(
  explanation: MoveExplanation,
  classification: Classification,
): AvatarCommentary {
  const emotion =
    EMOTION_BY_CLASSIFICATION[classification];

  // Prefer the actual coaching verdict because it explains
  // the reason behind the move's classification.
  const verdict = explanation.verdict.trim();

  // Use the first learning point to add useful context
  // when the verdict alone is insufficient.
  const firstPoint =
    explanation.points[0]?.explanation.trim();

  let commentary = verdict;

  if (
    firstPoint &&
    !commentary.toLowerCase().includes(
      firstPoint.toLowerCase(),
    )
  ) {
    commentary = `${commentary} ${firstPoint}`;
  }

  // Keep avatar commentary concise.
  const sentences = commentary.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];

  commentary = sentences
    .slice(0, 2)
    .join(" ")
    .trim();

  // Avoid excessively long speech.
  if (commentary.length > 240) {
    commentary = commentary.slice(0, 237).trimEnd() + "...";
  }

  return {
    commentary,
    emotion,
  };
}
