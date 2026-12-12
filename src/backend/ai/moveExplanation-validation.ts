
import { z } from "zod";

const engineLineSchema = z.object({
    multipv: z.number().int().min(1).max(20),
    move: z.string(),
    pv: z.string(),
    evaluation: z.number(),
    mate: z.number().nullable(),
});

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
        depth: z.number().int().min(1).max(100),
        bestLine: z.string(),
        topMoves: z.array(engineLineSchema).max(10),
    }),

    previousMoves: z.array(z.string()).max(20).default([]),
});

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
        })
    ).min(3).max(4),

    longTermImpact: z.string(),
    opponentResponse: z.string(),
    takeaway: z.string(),
});

export type ExplainMoveRequest = z.infer<
    typeof explainMoveRequestSchema
>;

export type MoveExplanation = z.infer<
    typeof moveExplanationSchema
>;
