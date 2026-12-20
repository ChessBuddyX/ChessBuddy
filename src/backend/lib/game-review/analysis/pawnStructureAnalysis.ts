
import { Chess } from "chess.js";

import type {
    PawnStructureFeature,
    PawnStructureSnapshot,
} from "@/types/game-review";

// --------------------------------------------------
// CONSTANTS
// --------------------------------------------------

const FILES = "abcdefgh";

// --------------------------------------------------
// SQUARE CONVERSION
// --------------------------------------------------

function getSquare(
    fileIndex: number,
    rowIndex: number,
): string {
    return `${FILES[fileIndex]}${8 - rowIndex}`;
}

// --------------------------------------------------
// GET PAWN SQUARES
// --------------------------------------------------

function getPawnSquares(
    board: ReturnType<Chess["board"]>,
    color: "w" | "b",
): string[] {
    const squares: string[] = [];

    board.forEach((row, rowIndex) => {
        row.forEach((piece, fileIndex) => {
            if (
                piece?.type === "p" &&
                piece.color === color
            ) {
                squares.push(
                    getSquare(fileIndex, rowIndex),
                );
            }
        });
    });

    return squares;
}

// --------------------------------------------------
// GET PAWN COORDINATES
// --------------------------------------------------

interface PawnCoordinate {
    file: number;
    rank: number;
    square: string;
}

function getPawnCoordinates(
    board: ReturnType<Chess["board"]>,
    color: "w" | "b",
): PawnCoordinate[] {
    const pawns: PawnCoordinate[] = [];

    board.forEach((row, rowIndex) => {
        row.forEach((piece, fileIndex) => {
            if (
                piece?.type === "p" &&
                piece.color === color
            ) {
                pawns.push({
                    file: fileIndex,
                    rank: 8 - rowIndex,
                    square: getSquare(fileIndex, rowIndex),
                });
            }
        });
    });

    return pawns;
}

// --------------------------------------------------
// ANALYZE PAWN STRUCTURES
// --------------------------------------------------

export function analyzePawnStructures(
    fen: string,
): PawnStructureFeature[] {
    const chess = new Chess(fen);
    const board = chess.board();

    const features: PawnStructureFeature[] = [];

    for (const color of ["w", "b"] as const) {
        const enemyColor = color === "w" ? "b" : "w";

        const ownPawns = getPawnCoordinates(board, color);
        const enemyPawns = getPawnCoordinates(board, enemyColor);

        const colorName =
            color === "w" ? "white" : "black";

        const fileGroups = new Map<
            number,
            PawnCoordinate[]
        >();

        for (const pawn of ownPawns) {
            const group = fileGroups.get(pawn.file) ?? [];

            group.push(pawn);
            fileGroups.set(pawn.file, group);
        }

        // ------------------------------------------
        // DOUBLED PAWNS
        // ------------------------------------------

        for (const pawns of fileGroups.values()) {
            if (pawns.length > 1) {
                features.push({
                    type: "doubledPawns",
                    color: colorName,
                    squares: pawns.map((pawn) => pawn.square),
                    description:
                        `${colorName} has doubled pawns on the same file.`,
                });
            }
        }

        // ------------------------------------------
        // ISOLATED PAWNS
        // ------------------------------------------

        for (const pawn of ownPawns) {
            const hasNeighboringPawn = ownPawns.some(
                (other) =>
                    Math.abs(other.file - pawn.file) === 1,
            );

            if (!hasNeighboringPawn) {
                features.push({
                    type: "isolatedPawns",
                    color: colorName,
                    squares: [pawn.square],
                    description:
                        `${colorName} has an isolated pawn without friendly pawns on adjacent files.`,
                });
            }
        }

        // ------------------------------------------
        // PASSED PAWNS
        // ------------------------------------------

        for (const pawn of ownPawns) {
            const enemyCanBlockOrChallenge = enemyPawns.some(
                (enemy) => {
                    const sameOrAdjacentFile =
                        Math.abs(enemy.file - pawn.file) <= 1;

                    const enemyIsAhead =
                        color === "w"
                            ? enemy.rank > pawn.rank
                            : enemy.rank < pawn.rank;

                    return (
                        sameOrAdjacentFile &&
                        enemyIsAhead
                    );
                },
            );

            if (!enemyCanBlockOrChallenge) {
                features.push({
                    type: "passedPawns",
                    color: colorName,
                    squares: [pawn.square],
                    description:
                        `${colorName} has a passed pawn with no opposing pawn ahead on its file or adjacent files.`,
                });
            }
        }

        // ------------------------------------------
        // CONNECTED PAWNS
        // ------------------------------------------

        const connected = new Set<string>();

        for (const pawn of ownPawns) {
            const neighbors = ownPawns.filter(
                (other) =>
                    Math.abs(other.file - pawn.file) === 1 &&
                    Math.abs(other.rank - pawn.rank) <= 1,
            );

            if (neighbors.length) {
                connected.add(pawn.square);

                for (const neighbor of neighbors) {
                    connected.add(neighbor.square);
                }
            }
        }

        if (connected.size >= 2) {
            features.push({
                type: "connectedPawns",
                color: colorName,
                squares: Array.from(connected),
                description:
                    `${colorName} has connected pawns supporting one another.`,
            });
        }

        // ------------------------------------------
        // PAWN ISLANDS
        // ------------------------------------------

        const occupiedFiles = Array.from(
            fileGroups.keys(),
        ).sort((a, b) => a - b);

        let islands = 0;
        let previousFile = -2;

        for (const file of occupiedFiles) {
            if (file !== previousFile + 1) {
                islands++;
            }

            previousFile = file;
        }

        if (islands > 1) {
            features.push({
                type: "pawnIslands",
                color: colorName,
                squares: getPawnSquares(board, color),
                description:
                    `${colorName} has ${islands} separate pawn islands.`,
            });
        }

        // ------------------------------------------
        // BACKWARD PAWN HEURISTIC
        // ------------------------------------------

        for (const pawn of ownPawns) {
            const hasSupportFromBehind = ownPawns.some(
                (other) =>
                    Math.abs(other.file - pawn.file) === 1 &&
                    (
                        color === "w"
                            ? other.rank < pawn.rank
                            : other.rank > pawn.rank
                    ),
            );

            if (hasSupportFromBehind) continue;

            const advanceRank =
                color === "w"
                    ? pawn.rank + 1
                    : pawn.rank - 1;

            if (
                advanceRank < 1 ||
                advanceRank > 8
            ) {
                continue;
            }

            const advanceSquare =
                `${FILES[pawn.file]}${advanceRank}`;

            const isControlledByEnemyPawn = enemyPawns.some(
                (enemy) =>
                    Math.abs(enemy.file - pawn.file) === 1 &&
                    (
                        color === "w"
                            ? enemy.rank === pawn.rank + 2
                            : enemy.rank === pawn.rank - 2
                    ),
            );

            if (isControlledByEnemyPawn) {
                features.push({
                    type: "backwardPawns",
                    color: colorName,
                    squares: [
                        pawn.square,
                        advanceSquare,
                    ],
                    description:
                        `${colorName} may have a backward pawn whose advance square is controlled by an opposing pawn.`,
                });
            }
        }
    }

    return features;
}

// --------------------------------------------------
// CREATE SNAPSHOT
// --------------------------------------------------

export function createPawnStructureSnapshot(
    nodeId: string,
    ply: number,
    fen: string,
): PawnStructureSnapshot {
    return {
        nodeId,
        ply,
        fen,
        features: analyzePawnStructures(fen),
    };
}
