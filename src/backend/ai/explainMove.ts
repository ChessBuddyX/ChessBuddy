
import { Chess } from "chess.js";
import axios from "axios";

import {
  explainMoveRequestSchema,
  moveExplanationSchema,
  moveAvatarSchema,
  type ExplainMoveRequest,
} from "@/backend/ai/validation/moveExplanation-validation";

import { buildMoveExplanationPrompt } from "./moveExplanationPrompt";

// --------------------------------------------------
// AVATAR EMOTION
// --------------------------------------------------

const EMOTION_BY_CLASSIFICATION = {
  brilliant: "excited",
  great: "impressed",
  best: "impressed",
  good: "happy",
  book: "calm",
  inaccuracy: "concerned",
  mistake: "disappointed",
  blunder: "shocked",
} as const;

// --------------------------------------------------
// CONVERT STOCKFISH UCI LINE TO SAN
// --------------------------------------------------

function uciLineToSan(
  fen: string,
  pv: string,
): string[] {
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

// --------------------------------------------------
// GENERATE AVATAR FROM AI COACH EXPLANATION
// --------------------------------------------------

function createAvatarCommentary(
  verdict: string,
  classification: ExplainMoveRequest["classification"],
) {
  // Use the AI Coach verdict as the Avatar's main reaction.
  // This ensures both components explain the same chess idea.
  let commentary = verdict.trim();

  // Keep only the first two sentences.
  const sentences =
    commentary.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];

  commentary = sentences
    .slice(0, 2)
    .join(" ")
    .trim();

  // Keep the spoken commentary reasonably short.
  if (commentary.length > 240) {
    commentary = commentary.slice(0, 237).trimEnd() + "...";
  }

  return moveAvatarSchema.parse({
    commentary,
    emotion: EMOTION_BY_CLASSIFICATION[classification],
  });
}

// --------------------------------------------------
// MAIN AI COACH SERVICE
// --------------------------------------------------

export async function explainMove(
  input: ExplainMoveRequest,
) {
  const data = explainMoveRequestSchema.parse(input);

  let isTerminal = false;
  try {
    isTerminal = new Chess(data.position.fenAfter).isGameOver();
  } catch {
    isTerminal = false;
  }

  const hasMate =
    data.engineAfter.possibleMate !== null ||
    data.engineAfter.topMoves.some((line) => line.mate !== null);

  // Make sure Stockfish analysis is ready (mate searches and game-over positions finish below depth 10).
  if (
    !isTerminal &&
    !hasMate &&
    (data.engineAfter.depth < 10 || !data.engineAfter.topMoves.length)
  ) {
    throw new Error("Stockfish analysis is not ready.");
  }

  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;

  if (!apiKey || !model) {
    throw new Error("LLM environment variables are missing.");
  }

  // --------------------------------------------------
  // PREPARE ENGINE LINES
  // --------------------------------------------------

  const engineLinesInSan = {
    bestLine: uciLineToSan(
      data.position.fenAfter,
      data.engineAfter.bestLine,
    ),

    alternatives: data.engineAfter.topMoves.map((line) => ({
      move: line.move,
      evaluation: line.evaluation,
      mate: line.mate,
      pv: uciLineToSan(
        data.position.fenAfter,
        line.pv,
      ),
    })),
  };

  // --------------------------------------------------
  // BUILD AI COACH PROMPT
  // --------------------------------------------------

  const prompt = buildMoveExplanationPrompt(
    data,
    engineLinesInSan,
  );

  // --------------------------------------------------
  // CALL GROQ ONCE
  // --------------------------------------------------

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
        JSON.stringify(
          error.response?.data ?? error.message,
          null,
          2,
        ),
      );

      throw new Error(
        error.response?.data?.error?.message ||
          "Failed to generate move explanation.",
      );
    }

    throw error;
  }

  // --------------------------------------------------
  // PARSE AI COACH RESPONSE
  // --------------------------------------------------

  const generatedText =
    result.choices?.[0]?.message?.content;

  if (
    !generatedText ||
    typeof generatedText !== "string"
  ) {
    throw new Error("LLM returned an empty response.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(generatedText);
  } catch {
    throw new Error("LLM returned invalid JSON.");
  }

  const explanation = moveExplanationSchema.parse(parsed);

  // --------------------------------------------------
  // GENERATE AVATAR FROM THE SAME RESPONSE
  // --------------------------------------------------

  const avatar = createAvatarCommentary(
    explanation.verdict,
    data.classification,
  );

  // --------------------------------------------------
  // RETURN BOTH
  // --------------------------------------------------

  return {
    ...explanation,
    avatar,
  };
}
