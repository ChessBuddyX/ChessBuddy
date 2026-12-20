
import { z } from "zod";

// --------------------------------------------------
// CLASSIFICATION
// --------------------------------------------------

export const moveClassificationSchema = z.enum([
  "brilliant",
  "great",
  "best",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
]);

// --------------------------------------------------
// ENGINE LINE
// --------------------------------------------------

const engineLineSchema = z.object({
  multipv: z.number().int().min(1).max(20),
  move: z.string(),
  pv: z.string(),
  evaluation: z.number(),
  mate: z.number().nullable(),
});

// --------------------------------------------------
// AI COACH REQUEST
// --------------------------------------------------

export const explainMoveRequestSchema = z.object({
  position: z.object({
    fenBefore: z.string().min(10).max(100),
    fenAfter: z.string().min(10).max(100),
  }),

  playedMove: z.object({
    san: z.string().min(1).max(20),
    uci: z.string().min(4).max(5),
    color: z.enum(["white", "black"]),
  }),

  engineAfter: z.object({
    positionEvaluation: z.number(),
    possibleMate: z.number().nullable(),
    depth: z.number().int().min(0).max(100),
    bestLine: z.string(),
    topMoves: z.array(engineLineSchema).max(10),
  }),

  classification: moveClassificationSchema,

  previousMoves: z.array(z.string()).max(20).default([]),
});

// --------------------------------------------------
// AI COACH RESPONSE
// --------------------------------------------------

export const moveExplanationSchema = z.object({
  verdict: z.string(),

  points: z.array(
    z.object({
      title: z.string(),
      explanation: z.string(),
      category: z.enum([
        "development",
        "center",
        "king-safety",
        "tactics",
        "piece-activity",
        "pawn-structure",
        "long-term-plan",
        "defense",
        "other",
      ]),
    }),
  ).length(3),

  longTermImpact: z.string(),
  opponentResponse: z.string(),
  takeaway: z.string(),
});

// --------------------------------------------------
// AVATAR RESPONSE
// --------------------------------------------------

export const avatarEmotionSchema = z.enum([
  "excited",
  "impressed",
  "happy",
  "calm",
  "concerned",
  "disappointed",
  "shocked",
]);

export const moveAvatarSchema = z.object({
  commentary: z.string().min(1),
  emotion: avatarEmotionSchema,
});

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type ExplainMoveRequest = z.infer<
  typeof explainMoveRequestSchema
>;

export type MoveExplanation = z.infer<
  typeof moveExplanationSchema
>;

export type MoveAvatar = z.infer<
  typeof moveAvatarSchema
>;

// The backend returns the AI Coach explanation
// together with the Avatar reaction.
export type MoveExplanationResult = MoveExplanation & {
  avatar: MoveAvatar;
};
