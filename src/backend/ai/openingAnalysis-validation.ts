import { z } from "zod";

const engineLineSchema = z.object({
  multipv: z.number().int().min(1).max(20),
  move: z.string(),
  pv: z.string(),
  evaluation: z.number(),
  mate: z.number().nullable(),
});

const popularMoveSchema = z.object({
  san: z.string().min(1).max(20),
  games: z.number().nonnegative(),
  whitePct: z.number().min(0).max(100),
  drawPct: z.number().min(0).max(100),
  blackPct: z.number().min(0).max(100),
  evalLoss: z.number().optional(),
  classification: z.string().optional(),
});

export const openingAnalysisRequestSchema = z.object({
  openingName: z.string().min(1).max(120),
  ecoRange: z.string().min(1).max(30),
  primarySide: z.enum(["white", "black"]),
  fen: z.string().min(10).max(120),
  pgn: z.string().max(400).default(""),
  stockfish: z.object({
    positionEvaluation: z.number(),
    possibleMate: z.number().nullable(),
    depth: z.number().int().min(1).max(100),
    bestLine: z.string(),
    topMoves: z.array(engineLineSchema).max(10),
  }),
  popularMoves: z.array(popularMoveSchema).max(10).default([]),
});

export const openingAnalysisSchema = z.object({
  overview: z.string(),
  weaknesses: z
    .array(
      z.object({
        title: z.string(),
        description: z.string(),
        vulnerableTargets: z.string(),
      }),
    )
    .min(2)
    .max(4),
  commonStrategicMistakes: z
    .array(
      z.object({
        mistake: z.string(),
        whyItHurts: z.string(),
        betterPlan: z.string(),
      }),
    )
    .min(2)
    .max(4),
  tacticalOpportunities: z
    .array(
      z.object({
        pattern: z.string(),
        trigger: z.string(),
        execution: z.string(),
      }),
    )
    .min(2)
    .max(4),
  strategicPlans: z.object({
    forWhite: z.array(z.string()).min(2).max(4),
    forBlack: z.array(z.string()).min(2).max(4),
  }),
  practicalRecommendations: z.array(z.string()).min(2).max(5),
});

export type OpeningAnalysisRequest = z.infer<
  typeof openingAnalysisRequestSchema
>;

export type OpeningAIAnalysis = z.infer<typeof openingAnalysisSchema>;
