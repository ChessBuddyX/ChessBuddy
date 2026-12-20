import axios from "axios";
import { Chess } from "chess.js";

import {
  openingAnalysisRequestSchema,
  openingAnalysisSchema,
  type OpeningAIAnalysis,
  type OpeningAnalysisRequest,
} from "@/backend/ai/openingAnalysis-validation";
import { buildOpeningAnalysisPrompt } from "./openingAnalysisPrompt";

function uciLineToSan(fen: string, pv: string): string[] {
  const chess = new Chess(fen);
  const sanMoves: string[] = [];

  for (const uci of pv.trim().split(/\s+/)) {
    if (!uci) continue;

    try {
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci.length > 4 ? { promotion: uci[4].toLowerCase() } : {}),
      });

      if (!move) break;

      sanMoves.push(move.san);
    } catch {
      break;
    }
  }

  return sanMoves;
}

export async function explainOpening(
  input: OpeningAnalysisRequest,
): Promise<OpeningAIAnalysis> {
  const data = openingAnalysisRequestSchema.parse(input);

  if (data.stockfish.depth < 10 || !data.stockfish.topMoves.length) {
    throw new Error("Stockfish analysis is not ready.");
  }

  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;

  if (!apiKey || !model) {
    throw new Error("LLM environment variables are missing.");
  }

  const engineLinesInSan = {
    bestLine: uciLineToSan(data.fen, data.stockfish.bestLine),
    alternatives: data.stockfish.topMoves.map((line) => {
      const sanPv = uciLineToSan(data.fen, line.pv);
      return {
        move: sanPv[0] ?? line.move,
        evaluation: line.evaluation,
        mate: line.mate,
        pv: sanPv,
      };
    }),
  };

  const prompt = buildOpeningAnalysisPrompt(data, engineLinesInSan);

  const { data: result } = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_completion_tokens: 1800,
      response_format: {
        type: "json_object",
      },
    },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      timeout: 120000,
    },
  );

  const generatedText = result.choices?.[0]?.message?.content;

  if (!generatedText) {
    throw new Error("LLM returned an empty response.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(generatedText);
  } catch {
    throw new Error("LLM returned invalid JSON.");
  }

  return openingAnalysisSchema.parse(parsed);
}
