
import {
    calculatePieceActivity,
} from "@/backend/lib/game-review/analysis/tactical-play/pieceActivity";

import type {
    PieceActivityAnalysis,
} from "@/types/game-review";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type ActivityColor = "w" | "b";

export interface PieceActivityAccumulator {
    total: number;
    mobility: number;
    squareControl: number;
    centralization: number;
    coordination: number;
    outposts: number;
    restriction: number;
    sampledPositions: number;
}

// --------------------------------------------------
// CREATE ACCUMULATOR
// --------------------------------------------------

export function createPieceActivityAccumulator(): PieceActivityAccumulator {
    return {
        total: 0,
        mobility: 0,
        squareControl: 0,
        centralization: 0,
        coordination: 0,
        outposts: 0,
        restriction: 0,
        sampledPositions: 0,
    };
}

// --------------------------------------------------
// ADD POSITION SAMPLE
// --------------------------------------------------

/**
 * Calculate piece activity for one color at a position
 * and add its values to the game-wide accumulator.
 *
 * Each sampled position contributes equally.
 */
export function addPieceActivitySample(
    accumulator: PieceActivityAccumulator,
    fen: string,
    color: ActivityColor,
): void {
    const activity = calculatePieceActivity(fen, color);

    // Pawn-only endings have no pieces eligible for this metric.
    const material = fen.split(" ")[0];
    if (!(color === "w" ? /[NBRQ]/ : /[nbrq]/).test(material)) return;
    accumulator.total += activity.total;
    accumulator.mobility += activity.mobility;
    accumulator.squareControl += activity.squareControl;
    accumulator.centralization += activity.centralization;
    accumulator.coordination += activity.coordination;
    accumulator.outposts += activity.outposts;
    accumulator.restriction += activity.restriction;

    accumulator.sampledPositions++;
}

// --------------------------------------------------
// AVERAGE
// --------------------------------------------------

function getAverage(
    total: number,
    count: number,
): number {
    if (count === 0) return 0;

    return Number(
        (total / count).toFixed(2),
    );
}

// --------------------------------------------------
// FINALIZE ANALYSIS
// --------------------------------------------------

export function finalizePieceActivity(
    accumulator: PieceActivityAccumulator,
): PieceActivityAnalysis {
    const count = accumulator.sampledPositions;

    if (count === 0) {
        return {
            score: 0,
            sampledPositions: 0,
            mobility: 0,
            squareControl: 0,
            centralization: 0,
            coordination: 0,
            outposts: 0,
            restriction: 0,
        };
    }

    return {
        score: getAverage(accumulator.total, count),

        sampledPositions: count,

        mobility: getAverage(accumulator.mobility, count),
        squareControl: getAverage(accumulator.squareControl, count),
        centralization: getAverage(accumulator.centralization, count),
        coordination: getAverage(accumulator.coordination, count),
        outposts: getAverage(accumulator.outposts, count),
        restriction: getAverage(accumulator.restriction, count),
    };
}
