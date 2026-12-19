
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

    const windows: number[][] = [];

    const firstWindow = positionWinPercents.slice(
        0,
        windowSize,
    );

    const repeatedFirstWindowCount = Math.max(
        0,
        Math.min(windowSize, positionWinPercents.length) - 2,
    );

    for (let i = 0; i < repeatedFirstWindowCount; i++) {
        windows.push(firstWindow);
    }

    for (
        let i = 0;
        i <= positionWinPercents.length - windowSize;
        i++
    ) {
        windows.push(
            positionWinPercents.slice(i, i + windowSize),
        );
    }

    return windows.slice(0, moveCount).map((window) => {
        const volatility = standardDeviation(window);

        return Math.max(
            0.5,
            Math.min(12, volatility),
        );
    });
}

// --------------------------------------------------
// WEIGHTED ACCURACY
// --------------------------------------------------

export function calculateWeightedAccuracy(
    records: WeightedAccuracyRecord[],
): number {
    if (!records.length) return 100;

    const totalWeight = records.reduce(
        (sum, record) => sum + record.weight,
        0,
    );

    if (totalWeight <= 0) return 100;

    const weightedMean =
        records.reduce(
            (sum, record) =>
                sum + record.accuracy * record.weight,
            0,
        ) / totalWeight;

    const harmonicMean =
        records.length /
        records.reduce(
            (sum, record) =>
                sum + 1 / Math.max(1, record.accuracy),
            0,
        );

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

    const weights = getVolatilityWeights(
        positionWinPercents,
        records.length,
    );

    const result = {} as PhaseAccuracyInput;

    for (const phase of phases) {
        const playerMoves: WeightedAccuracyRecord[] =
            records
                .map((record, index) => ({
                    accuracy: record.accuracy,
                    weight: weights[index] ?? 0.5,
                    color: record.color,
                    phase: record.phase,
                }))
                .filter(
                    (record) =>
                        record.color === color &&
                        record.phase === phase,
                );

        result[phase] = {
            accuracy: playerMoves.length
                ? calculateWeightedAccuracy(playerMoves)
                : 0,
        };
    }

    return result;
}
