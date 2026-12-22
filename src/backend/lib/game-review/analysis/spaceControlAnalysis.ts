
import { Chess, SQUARES } from "chess.js";

import type {
    SpaceControlAnalysis,
    SpaceControlMetrics,
    SpaceControlSnapshot,
} from "@/types/game-review";

import type { MainlineData } from "@/backend/lib/games/getMainline";

type Color = "w" | "b";

interface PositionSample {
    nodeId: string;
    ply: number;
    fen: string;
}

interface SpaceAccumulator {
    score: number;
    centralControl: number;
    territoryControl: number;
    pawnSpace: number;
    opponentRestriction: number;
    sampledPositions: number;
    timeline: SpaceControlSnapshot[];
}

const CORE_CENTER = ["d4", "e4", "d5", "e5"] as const;

const EXTENDED_CENTER = [
    "c3", "d3", "e3", "f3",
    "c4", "d4", "e4", "f4",
    "c5", "d5", "e5", "f5",
    "c6", "d6", "e6", "f6",
] as const;

const clamp = (value: number): number =>
    Math.max(0, Math.min(100, value));

const round = (value: number): number =>
    Number(value.toFixed(2));

function createAccumulator(): SpaceAccumulator {
    return {
        score: 0,
        centralControl: 0,
        territoryControl: 0,
        pawnSpace: 0,
        opponentRestriction: 0,
        sampledPositions: 0,
        timeline: [],
    };
}

function isOpponentHalf(square: string, color: Color): boolean {
    const rank = Number(square[1]);

    return color === "w" ? rank >= 5 : rank <= 4;
}

function getPawnSpace(chess: Chess, color: Color): number {
    const board = chess.board();

    let advancedPawns = 0;

    const pawnTargets = new Set<string>();

    for (let rankIndex = 0; rankIndex < 8; rankIndex++) {
        const row = board[rankIndex];

        if (!row) {
            continue;
        }

        for (let fileIndex = 0; fileIndex < 8; fileIndex++) {
            const piece = row[fileIndex];

            if (
                !piece ||
                piece.type !== "p" ||
                piece.color !== color
            ) {
                continue;
            }

            const rank = 8 - rankIndex;

            const isAdvanced =
                color === "w" ? rank >= 4 : rank <= 5;

            if (isAdvanced) {
                advancedPawns++;
            }

            const targetRank = rank + (color === "w" ? 1 : -1);

            for (const fileOffset of [-1, 1]) {
                const targetFileIndex = fileIndex + fileOffset;

                if (
                    targetFileIndex < 0 ||
                    targetFileIndex > 7 ||
                    targetRank < 1 ||
                    targetRank > 8
                ) {
                    continue;
                }

                const targetFile = String.fromCharCode(
                    97 + targetFileIndex,
                );

                const target = `${targetFile}${targetRank}`;

                if (isOpponentHalf(target, color)) {
                    pawnTargets.add(target);
                }
            }
        }
    }

    const pawnControlledSquares = pawnTargets.size;

    const advancementScore = Math.min(
        100,
        (advancedPawns / 4) * 100,
    );

    const pawnControlScore = Math.min(
        100,
        (pawnControlledSquares / 8) * 100,
    );

    return clamp(
        advancementScore * 0.6 +
        pawnControlScore * 0.4,
    );
}

export function analyzeSpaceControlPosition(
    fen: string,
    color: Color,
): SpaceControlMetrics {
    const chess = new Chess(fen);
    const opponent: Color = color === "w" ? "b" : "w";

    // Core and extended center.
    const coreControlled = CORE_CENTER.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const extendedControlled = EXTENDED_CENTER.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const coreScore =
        (coreControlled / CORE_CENTER.length) * 100;

    const extendedScore =
        (extendedControlled / EXTENDED_CENTER.length) * 100;

    const centralControl = clamp(
        coreScore * 0.65 + extendedScore * 0.35,
    );

    // Attacked squares in the opponent's half.
    const opponentHalfSquares = SQUARES.filter(
        (square) => isOpponentHalf(square, color),
    );

    const controlledTerritory = opponentHalfSquares.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const territoryControl = clamp(
        (controlledTerritory / opponentHalfSquares.length) * 100,
    );

    // Pawn-supported space, not general piece activity.
    const pawnSpace = getPawnSpace(chess, color);

    // Pressure on actual opposing pieces.
    const opponentPieces = SQUARES.filter((square) => {
        const piece = chess.get(square);

        return piece != null && piece.color === opponent;
    });

    const pressuredPieces = opponentPieces.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const opponentRestriction =
        opponentPieces.length === 0
            ? 0
            : clamp(
                (pressuredPieces / opponentPieces.length) * 100,
            );

    const score = clamp(
        centralControl * 0.35 +
        territoryControl * 0.30 +
        pawnSpace * 0.20 +
        opponentRestriction * 0.15,
    );

    return {
        score: round(score),
        centralControl: round(centralControl),
        territoryControl: round(territoryControl),
        pawnSpace: round(pawnSpace),
        opponentRestriction: round(opponentRestriction),
    };
}

function addSample(
    accumulator: SpaceAccumulator,
    sample: PositionSample,
    metrics: SpaceControlMetrics,
): void {
    accumulator.score += metrics.score;
    accumulator.centralControl += metrics.centralControl;
    accumulator.territoryControl += metrics.territoryControl;
    accumulator.pawnSpace += metrics.pawnSpace;
    accumulator.opponentRestriction += metrics.opponentRestriction;
    accumulator.sampledPositions++;

    accumulator.timeline.push({
        nodeId: sample.nodeId,
        ply: sample.ply,
        ...metrics,
    });
}

function finalize(
    accumulator: SpaceAccumulator,
): SpaceControlAnalysis {
    const count = accumulator.sampledPositions;

    if (count === 0) {
        return {
            score: 0,
            centralControl: 0,
            territoryControl: 0,
            pawnSpace: 0,
            opponentRestriction: 0,
            sampledPositions: 0,
            timeline: [],
        };
    }

    return {
        score: round(accumulator.score / count),
        centralControl: round(accumulator.centralControl / count),
        territoryControl: round(accumulator.territoryControl / count),
        pawnSpace: round(accumulator.pawnSpace / count),
        opponentRestriction: round(
            accumulator.opponentRestriction / count,
        ),
        sampledPositions: count,
        timeline: accumulator.timeline,
    };
}

export function analyzeGameSpaceControl(
    mainline: MainlineData,
): {
    white: SpaceControlAnalysis;
    black: SpaceControlAnalysis;
} {
    const white = createAccumulator();
    const black = createAccumulator();

    const samples: PositionSample[] = [
        {
            nodeId: "root",
            ply: 0,
            fen: mainline.startingFen,
        },
        ...mainline.moves.map((move) => ({
            nodeId: move.nodeId,
            ply: move.ply,
            fen: move.afterFen,
        })),
    ];

    for (const sample of samples) {
        addSample(
            white,
            sample,
            analyzeSpaceControlPosition(sample.fen, "w"),
        );

        addSample(
            black,
            sample,
            analyzeSpaceControlPosition(sample.fen, "b"),
        );
    }

    return {
        white: finalize(white),
        black: finalize(black),
    };
}
