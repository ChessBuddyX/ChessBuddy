
import { apiFetch } from "@/app/clientRequests";
import { Chess } from "chess.js";
import type { VariationNode } from "@/app/hooks/chess/useChessGame";
import type { EngineAnalysisState } from "@/types/engine";

import type { Classification } from "@/app/hooks/chess/useMoveClassification";

import type {
  MoveExplanationResult,
} from "@/backend/ai/validation/moveExplanation-validation";

interface RequestMoveExplanationParams {
  node: VariationNode;
  parentNode: VariationNode;
  analysis: EngineAnalysisState;
  classification: Classification;
}

export default async function requestMoveExplanation({
  node,
  parentNode,
  analysis,
  classification,
}: RequestMoveExplanationParams): Promise<MoveExplanationResult> {
  if (!node.move) {
    throw new Error("No move is selected.");
  }

  if (analysis.fen !== node.fen) {
    throw new Error("Waiting for Stockfish analysis...");
  }

  let isTerminal = false;
  try {
    isTerminal = new Chess(node.fen).isGameOver();
  } catch {
    isTerminal = false;
  }

  const hasMate =
    Boolean(analysis.possibleMate) ||
    analysis.topMoves.some((line) => line.mate !== null);

  if (
    !isTerminal &&
    !hasMate &&
    (analysis.depth < 10 ||
      !analysis.topMoves.some((line) => line.multipv === 1))
  ) {
    throw new Error("Stockfish analysis is not ready yet.");
  }

  const move = node.move;

  const payload = {
    position: {
      fenBefore: parentNode.fen,
      fenAfter: node.fen,
    },

    playedMove: {
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion ?? ""}`,
      color:
        move.color === "w"
          ? ("white" as const)
          : ("black" as const),
    },

    engineAfter: {
      positionEvaluation: analysis.positionEvaluation,
      possibleMate: analysis.possibleMate
        ? Number(analysis.possibleMate)
        : null,
      depth: analysis.depth,
      bestLine: analysis.bestLine,
      topMoves: analysis.topMoves.slice(0, 3),
    },

    classification,
    previousMoves: [],
  };

  const response = await apiFetch("/api/games/explain-move", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Unable to explain this move.",
    );
  }

  return result.explanation as MoveExplanationResult;
}
