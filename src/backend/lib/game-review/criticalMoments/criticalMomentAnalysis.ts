
import type {
    CriticalMoment,
    MoveClassification,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

// --------------------------------------------------
// CRITICAL MOMENT REASON
// --------------------------------------------------

export function getCriticalMomentReason(
    classification: MoveClassification,
    expectedPointsLoss: number,
    evaluationBeforeWhiteCp: number,
    evaluationAfterWhiteCp: number,
): string | null {
    const evaluationSwing = Math.abs(
        evaluationAfterWhiteCp - evaluationBeforeWhiteCp,
    );

    if (classification === "blunder") {
        return "A major evaluation loss classified as a blunder.";
    }

    if (classification === "mistake") {
        return "A significant evaluation loss classified as a mistake.";
    }

    if (classification === "inaccuracy") {
        return "An inaccurate move that reduced the position's evaluation.";
    }

    if (expectedPointsLoss >= 0.12) {
        return "A substantial change in expected points.";
    }

    if (evaluationSwing >= 200) {
        return "A major change in the engine evaluation.";
    }

    return null;
}

// --------------------------------------------------
// CREATE CRITICAL MOMENT
// --------------------------------------------------

export function createCriticalMoment(
    move: MainlineData["moves"][number],
    classification: MoveClassification,
    evaluationBeforeWhiteCp: number,
    evaluationAfterWhiteCp: number,
    expectedPointsLoss: number,
): CriticalMoment | null {
    const reason = getCriticalMomentReason(
        classification,
        expectedPointsLoss,
        evaluationBeforeWhiteCp,
        evaluationAfterWhiteCp,
    );

    if (!reason) return null;

    return {
        nodeId: move.nodeId,
        ply: move.ply,
        fen: move.beforeFen,
        sideToMove:
            move.move.color === "w" ? "white" : "black",
        moveUci: move.uci,
        reason: "AI Coach explanation is unavailable for this position.",
        classification,
        evaluationBeforeWhiteCp,
        evaluationAfterWhiteCp,
    };
}
