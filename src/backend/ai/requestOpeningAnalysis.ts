import { apiFetch } from "@/app/clientRequests";
import type { OpeningAIAnalysis } from "@/backend/ai/openingAnalysis-validation";
import type { EngineAnalysisState } from "@/types/engine";

interface RequestOpeningAnalysisParams {
  openingName: string;
  ecoRange: string;
  primarySide: "white" | "black";
  fen: string;
  pgn: string;
  analysis: EngineAnalysisState;
  popularMoves?: {
    san: string;
    games: number;
    whitePct: number;
    drawPct: number;
    blackPct: number;
    evalLoss?: number;
    classification?: string;
  }[];
}

export default async function requestOpeningAnalysis({
  openingName,
  ecoRange,
  primarySide,
  fen,
  pgn,
  analysis,
  popularMoves = [],
}: RequestOpeningAnalysisParams): Promise<OpeningAIAnalysis> {
  if (analysis.fen !== fen) {
    throw new Error("Waiting for Stockfish analysis...");
  }

  if (
    analysis.depth < 10 ||
    !analysis.topMoves.some((line) => line.multipv === 1)
  ) {
    throw new Error("Stockfish analysis is not ready yet.");
  }

  const payload = {
    openingName,
    ecoRange,
    primarySide,
    fen,
    pgn,
    stockfish: {
      positionEvaluation: analysis.positionEvaluation,
      possibleMate: analysis.possibleMate
        ? Number(analysis.possibleMate)
        : null,
      depth: analysis.depth,
      bestLine: analysis.bestLine,
      topMoves: analysis.topMoves.slice(0, 5),
    },
    popularMoves: popularMoves.slice(0, 10),
  };

  const response = await apiFetch("/api/openings/explain", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to generate opening insights.");
  }

  return result.analysis as OpeningAIAnalysis;
}
