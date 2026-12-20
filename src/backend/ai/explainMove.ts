
import { Chess } from "chess.js";
import axios from "axios";

import {
  explainMoveRequestSchema,
  moveExplanationSchema,
  type ExplainMoveRequest,
} from "@/backend/ai/moveExplanation-validation";

import { buildMoveExplanationPrompt } from "./moveExplanationPrompt";

function uciLineToSan(fen: string, pv: string): string[] {
  const chess = new Chess(fen);
  const sanMoves: string[] = [];

  for (const uci of pv.trim().split(/\s+/)) {
    if (!uci) continue;

    try {
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci.length > 4
          ? { promotion: uci[4].toLowerCase() }
          : {}),
      });

      if (!move) break;

      sanMoves.push(move.san);
    } catch {
      break;
    }
  }

  return sanMoves;
}

export async function explainMove(input: ExplainMoveRequest) {
  const data = explainMoveRequestSchema.parse(input);

  if (data.engineAfter.depth < 10 || !data.engineAfter.topMoves.length) {
    throw new Error("Stockfish analysis is not ready.");
  }

  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;

  if (!apiKey || !model) {
    throw new Error("LLM environment variables are missing.");
  }

  const engineLinesInSan = {
    bestLine: uciLineToSan(
      data.position.fenAfter,
      data.engineAfter.bestLine,
    ),

    alternatives: data.engineAfter.topMoves.map((line) => ({
      move: line.move,
      evaluation: line.evaluation,
      mate: line.mate,
      pv: uciLineToSan(data.position.fenAfter, line.pv),
    })),
  };

  const prompt = buildMoveExplanationPrompt(data, engineLinesInSan);

  let result;

  try {
    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        max_completion_tokens: 1800,
        reasoning_effort: "low",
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

    result = response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Groq API Error:",
        JSON.stringify(error.response?.data ?? error.message, null, 2),
      );

      throw new Error(
        error.response?.data?.error?.message ||
          "Failed to generate move explanation.",
      );
    }

    throw error;
  }

  const generatedText = result.choices?.[0]?.message?.content;

  if (!generatedText || typeof generatedText !== "string") {
    throw new Error("LLM returned an empty response.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(generatedText);
  } catch {
    throw new Error("LLM returned invalid JSON.");
  }

  return moveExplanationSchema.parse(parsed);
}
