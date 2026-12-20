import { z } from "zod";

export const avatarClassifications = [
  "brilliant",
  "great",
  "best",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
] as const;

export const avatarCommentaryRequestSchema = z.object({
  fenBefore: z.string().min(1),
  fenAfter: z.string().min(1),
  move: z.string().min(1),
  classification: z.enum(avatarClassifications),
  evaluation: z.number(),
  bestMove: z.string().optional(),
});

export const avatarCommentarySchema = z.object({
  commentary: z.string().min(1).max(180),
  emotion: z.enum([
    "excited",
    "impressed",
    "happy",
    "calm",
    "concerned",
    "disappointed",
    "shocked",
  ]),
});

export type AvatarCommentaryRequest = z.infer<
  typeof avatarCommentaryRequestSchema
>;

export type AvatarCommentary = z.infer<
  typeof avatarCommentarySchema
>;