import { Chess } from "chess.js";
import { z } from "zod";
import type { GameAIReport, GameReview } from "@/types/game-review";
import type { MainlineData, MainlineMove } from "@/backend/lib/games/getMainline";

const observations = z.array(z.string().trim().min(1).max(400)).max(3);
const playerReport = z.object({
  summary: z.string().trim().min(1).max(1000),
  strengths: observations,
  weaknesses: observations,
  recommendations: observations.min(1),
});
const responseSchema = z.object({ white: playerReport, black: playerReport });

type ReviewData = Pick<GameReview, "white" | "black" | "moves">;
type Reports = Record<"white" | "black", GameAIReport>;

function notation(position: MainlineMove, uci: string) {
  try {
    return new Chess(position.beforeFen).move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    }).san;
  } catch {
    return null;
  }
}

// Send only the selected chess facts. Titles, account data, comments and
// previously generated explanations are excluded from the model input.
export function coachingEvidence(review: ReviewData, mainline: MainlineData, color: "white" | "black") {
  const player = review[color];
  const side = color === "white" ? "w" : "b";
  const moves = review.moves.filter(m => mainline.moves[m.ply - 1]?.move.color === side);
  const tactical = player.analysis.tacticalPlay;
  const missed = new Set(tactical.events.filter(e => e.missedOpportunity).map(e => e.ply));
  const examples = moves.filter(m => ["great", "brilliant", "best"].includes(m.classification))
    .sort((a, b) => Number(a.classification === "best") - Number(b.classification === "best"))
    .slice(0, 2);
  const errors = moves.filter(m => missed.has(m.ply) || ["mistake", "blunder", "inaccuracy"].includes(m.classification))
    .sort((a, b) => b.expectedPointsLoss - a.expectedPointsLoss)
    .slice(0, 3);
  return {
    moves: moves.length,
    accuracy: moves.length ? player.accuracy : null,
    counts: player.counts,
    phases: Object.entries(player.phases)
      .filter(([, stats]) => stats.moveCount > 0)
      .map(([phase, stats]) => ({ phase, moves: stats.moveCount, accuracy: stats.accuracy })),
    tacticalDecisions: tactical.opportunities,
    missedOpportunities: tactical.missed,
    examples: [...new Set([...examples, ...errors])].map(m => {
      const position = mainline.moves[m.ply - 1];
      return {
        moveNumber: Number(position.beforeFen.split(" ")[5]),
        played: notation(position, position.uci),
        engineChoice: notation(position, m.bestMoveUci),
        classification: m.classification,
        phase: m.phase,
        missedOpportunity: missed.has(m.ply),
        estimatedLossPercentagePoints: Number((m.expectedPointsLoss * 100).toFixed(1)),
      };
    }),
  };
}

const instructions = `You are a chess coach writing for a beginner. Return a JSON object with two keys,
white and black. Each value must have the exact shape
{"summary":"one or two sentences","strengths":["..."],"weaknesses":["..."],"recommendations":["..."]}.
Speak directly to the player of that color. Use only that player's supplied evidence.
Give one or two short, concrete observations per list and at least one practical exercise.
Use move numbers and the given chess notation when examples exist. For a costly move, compare
what was played to the engine choice. Never invent moves, motifs, results or reasons for an evaluation.
Only mention phases that were played. A short phase is weak evidence. If a strength or weakness
cannot be supported, use an empty array for it. If no moves were played, say so and suggest
playing a longer game. Avoid jargon, markdown, and generic praise.`;

export async function generateGameReports(review: ReviewData, mainline: MainlineData): Promise<Reports> {
  const { GROQ_API_KEY, GROQ_MODEL } = process.env;
  if (!GROQ_API_KEY || !GROQ_MODEL) throw new Error("Missing coaching configuration");
  const evidence = {
    white: coachingEvidence(review, mainline, "white"),
    black: coachingEvidence(review, mainline, "black"),
  };
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + GROQ_API_KEY,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.2,
      max_completion_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: JSON.stringify(evidence) },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error("Coaching service returned " + response.status);
  const completion = await response.json();
  const result = responseSchema.parse(JSON.parse(completion.choices[0].message.content));
  const generatedAt = new Date();
  return {
    white: { ...result.white, generatedAt },
    black: { ...result.black, generatedAt },
  };
}
