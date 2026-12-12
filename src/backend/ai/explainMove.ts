
import { Chess } from "chess.js";

import {
    explainMoveRequestSchema,
    moveExplanationSchema,
    type ExplainMoveRequest,
} from "@/backend/ai/moveExplanation-validation";

import { buildMoveExplanationPrompt } from
    "./moveExplanationPrompt";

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

    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL;

    if (!apiKey || !model) {
        throw new Error("Gemini environment variables are missing.");
    }

    const engineLinesInSan = {
        bestLine: uciLineToSan(
            data.position.fenAfter,
            data.engineAfter.bestLine
        ),

        alternatives: data.engineAfter.topMoves.map((line) => ({
            move: line.move,
            evaluation: line.evaluation,
            mate: line.mate,
            pv: uciLineToSan(data.position.fenAfter, line.pv),
        })),
    };

    const prompt = buildMoveExplanationPrompt(
        data,
        engineLinesInSan
    );

    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
                contents: [
                    {
                        role: "user",
                        parts: [{ text: prompt }],
                    },
                ],
                generationConfig: {
                    temperature: 0.3,
                    responseMimeType: "application/json",
                    maxOutputTokens: 1800,
                },
            }),
            signal: AbortSignal.timeout(30000),
        }
    );

    if (!response.ok) {
        const details = await response.text();

        console.error("Gemini API error:", details);

        throw new Error("Gemini could not generate the explanation.");
    }

    const result = await response.json();

    const generatedText = result.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text ?? "")
        .join("");

    if (!generatedText) {
        throw new Error("Gemini returned an empty response.");
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(generatedText);
    } catch {
        throw new Error("Gemini returned invalid JSON.");
    }

    return moveExplanationSchema.parse(parsed);
}
