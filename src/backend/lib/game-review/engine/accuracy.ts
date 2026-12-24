
import type {
    GamePhase,
} from "@/types/game-review";

import type {
    MoveAccuracyRecord,
    PhaseAccuracyInput,
    WeightedAccuracyRecord,
} from "../types";

// --------------------------------------------------
// WIN PERCENTAGE
// --------------------------------------------------

export function winPercent(
    scoreCp: number,
    mate: number | null = null,
): number {
    if (mate !== null) {
        return mate > 0 ? 100 : 0;
    }

    const cp = Math.max(
        -1000,
        Math.min(1000, scoreCp),
    );

    return 100 / (1 + Math.exp(-0.00368208 * cp));
}

// --------------------------------------------------
// MOVE ACCURACY
// --------------------------------------------------

export function calculateMoveAccuracy(
    beforeScore: number,
    beforeMate: number | null,
    afterScore: number,
    afterMate: number | null,
): number {
    const before = winPercent(beforeScore, beforeMate);
    const after = winPercent(afterScore, afterMate);

    const winLoss = Math.max(0, before - after);

    if (winLoss === 0) return 100;

    const accuracy =
        103.1668100711649 *
        Math.exp(-0.04354415386753951 * winLoss) -
        3.166924740191411;

    return Number(
        Math.max(0, Math.min(100, accuracy)).toFixed(2),
    );
}

// --------------------------------------------------
// STANDARD DEVIATION
// --------------------------------------------------

export function standardDeviation(
    values: number[],
): number {
    if (!values.length) return 0;

    const mean =
        values.reduce((sum, value) => sum + value, 0) /
        values.length;

    const variance =
        values.reduce(
            (sum, value) => sum + (value - mean) ** 2,
            0,
        ) / values.length;

    return Math.sqrt(variance);
}

// --------------------------------------------------
// VOLATILITY WEIGHTS
// --------------------------------------------------

export function getVolatilityWeights(
    positionWinPercents: number[],
    moveCount: number,
): number[] {
    const windowSize = Math.max(
        2,
        Math.min(8, Math.floor(moveCount / 10)),
    );

    // Each window ends at the position after this decision. Never use future moves.
    return Array.from({ length: moveCount }, (_, i) => {
        const end = i + 2;
        const sample = positionWinPercents.slice(Math.max(0, end - windowSize), end);
        // Smoothly saturate so a single large swing cannot dominate the game.
        return 1 + 2 * Math.tanh(standardDeviation(sample) / 10);
    });
}

// --------------------------------------------------
// WEIGHTED ACCURACY
// --------------------------------------------------

export function calculateWeightedAccuracy(
    records: WeightedAccuracyRecord[],
): number {
    if (!records.length) return 0;

    const totalWeight = records.reduce(
        (sum, record) => sum + record.weight,
        0,
    );

    if (totalWeight <= 0) return 0;

    const weightedMean =
        records.reduce(
            (sum, record) =>
                sum + record.accuracy * record.weight,
            0,
        ) / totalWeight;

    // A shifted harmonic mean keeps zero-accuracy moves finite without
    // letting a single blunder erase the rest of a long game.
    const offset = 20;
    const harmonicMean = totalWeight / records.reduce(
        (sum, record) => sum + record.weight / (offset + record.accuracy), 0,
    ) - offset;

    return Number(
        Math.max(
            0,
            Math.min(100, (weightedMean + harmonicMean) / 2),
        ).toFixed(2),
    );
}

// --------------------------------------------------
// GAME ACCURACY
// --------------------------------------------------

export function calculateGameAccuracy(
    accuracies: number[],
    moveColors: ("w" | "b")[],
    positionWinPercents: number[],
    color: "w" | "b",
): number {
    const weights = getVolatilityWeights(
        positionWinPercents,
        accuracies.length,
    );

    const playerMoves = accuracies
        .map((accuracy, index) => ({
            accuracy,
            weight: weights[index] ?? 0.5,
            color: moveColors[index],
        }))
        .filter((move) => move.color === color);

    return calculateWeightedAccuracy(playerMoves);
}

// --------------------------------------------------
// PHASE ACCURACY
// --------------------------------------------------

export function calculatePhaseAccuracy(
    records: MoveAccuracyRecord[],
    positionWinPercents: number[],
    color: "w" | "b",
): PhaseAccuracyInput {
    const phases: GamePhase[] = [
        "opening",
        "middlegame",
        "endgame",
    ];

    const result = {} as PhaseAccuracyInput;

    for (const phase of phases) {
        const start = records.findIndex(record => record.phase === phase);
        const segment = records.filter(record => record.phase === phase);
        const weights = getVolatilityWeights(
            positionWinPercents.slice(start, start + segment.length + 1),
            segment.length,
        );
        const playerMoves = segment.map((record, index) => ({
            ...record, weight: weights[index],
        })).filter(record => record.color === color);

        result[phase] = {
            accuracy: playerMoves.length
                ? calculateWeightedAccuracy(playerMoves)
                : 0,
        };
    }

    return result;
}
