import type { OpeningAnalysisRequest } from "./openingAnalysis-validation";

interface SanEngineLines {
  bestLine: string[];
  alternatives: {
    move: string;
    evaluation: number;
    mate: number | null;
    pv: string[];
  }[];
}

export function buildOpeningAnalysisPrompt(
  data: OpeningAnalysisRequest,
  engineLinesInSan: SanEngineLines,
): string {
  return `You are an encouraging, beginner-friendly chess grandmaster coach.
Explain the typical weaknesses, strategic mistakes, vulnerable positions, and tactical opportunities of the chess opening below using the provided concrete Stockfish analysis and Lichess popularity data.

Opening: ${data.openingName} (${data.ecoRange})
Primary Side: ${data.primarySide}
Moves: ${data.pgn || "Starting position"}
FEN: ${data.fen}

Concrete Stockfish Analysis (depth ${data.stockfish.depth}):
- Evaluation (White perspective, pawns): ${data.stockfish.positionEvaluation.toFixed(2)}
- Possible Mate: ${data.stockfish.possibleMate ?? "None"}
- Best Continuation (SAN): ${engineLinesInSan.bestLine.join(" ") || "N/A"}
- Top Candidate Lines:
${engineLinesInSan.alternatives
  .map(
    (alt, idx) =>
      `  ${idx + 1}. ${alt.move} (eval: ${alt.evaluation.toFixed(2)}${alt.mate !== null ? `, mate ${alt.mate}` : ""}) -> ${alt.pv.join(" ")}`,
  )
  .join("\n")}

${
  data.popularMoves.length > 0
    ? `Popular Continuations from Lichess Explorer:
${data.popularMoves
  .map(
    (m) =>
      `  - ${m.san}: ${m.games} games (W ${m.whitePct.toFixed(0)}% / D ${m.drawPct.toFixed(0)}% / B ${m.blackPct.toFixed(0)}%)${
        m.classification ? ` [${m.classification}${m.evalLoss !== undefined ? `, loss ${m.evalLoss.toFixed(2)}` : ""}]` : ""
      }`,
  )
  .join("\n")}`
    : ""
}

Return ONLY valid JSON matching this exact structure:
{
  "overview": "2-3 beginner-friendly sentences explaining the opening's core identity and dynamic tension.",
  "weaknesses": [
    {
      "title": "Short weakness title",
      "description": "Beginner-friendly explanation of the structural or positional weakness.",
      "vulnerableTargets": "Specific squares, pawns, or pieces (e.g. f7, c3, dark squares)"
    }
  ],
  "commonStrategicMistakes": [
    {
      "mistake": "Common amateur strategic error in this opening",
      "whyItHurts": "Concrete consequence grounded in chess logic and Stockfish ideas",
      "betterPlan": "Practical alternative plan"
    }
  ],
  "tacticalOpportunities": [
    {
      "pattern": "Tactical theme name",
      "trigger": "What creates the opportunity",
      "execution": "How to spot and execute it"
    }
  ],
  "strategicPlans": {
    "forWhite": ["2-3 concise actionable plans for White"],
    "forBlack": ["2-3 concise actionable plans for Black"]
  },
  "practicalRecommendations": ["3-4 concise practical tips for playing with or against this opening"]
}

Rules:
- Keep arrays between 2 and 4 items (3-4 for practicalRecommendations).
- Use clear, jargon-light language beginners can apply immediately.
- Ground tactical and positional claims in the actual position and Stockfish lines provided.`;
}
