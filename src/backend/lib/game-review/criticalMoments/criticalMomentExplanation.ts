
import type {
    ExplainMoveRequest,
} from "@/backend/ai/validation/moveExplanation-validation";

import type {
    MoveClassification,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

import type {
    CandidateMove,
} from "@/app/hooks/chess/useMoveClassification";

import type { ReviewDepth } from "@/backend/lib/game-review/config";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface EnginePosition {
    candidates: CandidateMove[];
    best: CandidateMove;
}

interface BuildCriticalMomentExplanationInput {
    depth: ReviewDepth;
    move: MainlineData["moves"][number];
    classification: MoveClassification;
    afterPosition: EnginePosition;
    previousMoves: string[];
}

// --------------------------------------------------
// BUILD AI COACH REQUEST
// --------------------------------------------------

export function buildCriticalMomentExplanationRequest({
    depth,
    move,
    classification,
    afterPosition,
    previousMoves,
}: BuildCriticalMomentExplanationInput): ExplainMoveRequest {
    return {
        position: {
            fenBefore: move.beforeFen,
            fenAfter: move.afterFen,
        },

        playedMove: {
            san: move.move.san,
            uci: move.uci,
            color: move.move.color === "w" ? "white" : "black",
        },

        engineAfter: {
            positionEvaluation: afterPosition.best.score,
            possibleMate: afterPosition.best.mate,
            depth,
            bestLine: afterPosition.best.pv.join(" "),

            topMoves: afterPosition.candidates
                .slice(0, 10)
                .map((candidate, index) => ({
                    multipv: index + 1,
                    move: candidate.uci,
                    pv: candidate.pv.join(" "),
                    evaluation: candidate.score,
                    mate: candidate.mate,
                })),
        },

        classification,
        previousMoves: previousMoves.slice(-20),
    };
}
