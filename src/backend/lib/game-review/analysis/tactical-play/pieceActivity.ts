
import { Chess, type Square } from "chess.js";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type ActivityColor = "w" | "b";

export interface PieceActivityBreakdown {
    mobility: number;
    squareControl: number;
    centralization: number;
    coordination: number;
    outposts: number;
    restriction: number;
    total: number;
}

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const FILES = "abcdefgh";

const ACTIVITY_WEIGHTS = {
    mobility: 25,
    squareControl: 20,
    centralization: 15,
    coordination: 15,
    outposts: 10,
    restriction: 15,
} as const;

const PIECE_MAX_MOBILITY: Record<string, number> = {
    n: 8,
    b: 13,
    r: 14,
    q: 27,
};

// --------------------------------------------------
// BASIC HELPERS
// --------------------------------------------------

function getActivityPieces(
    chess: Chess,
    color: ActivityColor,
) {
    return chess.board().flatMap((row) =>
        row.filter(
            (
                piece,
            ): piece is NonNullable<typeof piece> =>
                piece !== null &&
                piece.color === color &&
                ["n", "b", "r", "q"].includes(piece.type),
        ),
    );
}
function getPawnCoordinates(
    chess: Chess,
    color: ActivityColor,
) {
    const pawns: {
        file: number;
        rank: number;
        square: Square;
    }[] = [];

    chess.board().forEach((row, rowIndex) => {
        row.forEach((piece, fileIndex) => {
            if (
                piece?.type === "p" &&
                piece.color === color
            ) {
                pawns.push({
                    file: fileIndex,
                    rank: 8 - rowIndex,
                    square: piece.square,
                });
            }
        });
    });

    return pawns;
}

// --------------------------------------------------
// 1. MOBILITY
// --------------------------------------------------

function getPieceMobility(
    chess: Chess,
    square: Square,
    color: ActivityColor,
): number {
    let mobility = 0;

    for (const file of FILES) {
        for (let rank = 1; rank <= 8; rank++) {
            const target = `${file}${rank}` as Square;

            if (target === square) continue;

            const targetPiece = chess.get(target);

            if (targetPiece?.color === color) continue;

            const attackers = chess.attackers(target, color);

            if (attackers.includes(square)) {
                mobility++;
            }
        }
    }

    return mobility;
}

// --------------------------------------------------
// 2. CENTRALIZATION
// --------------------------------------------------

function getCentrality(square: Square): number {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]) - 1;

    const centerSquares = [
        [3, 3],
        [4, 3],
        [3, 4],
        [4, 4],
    ];

    const distance = Math.min(
        ...centerSquares.map(
            ([centerFile, centerRank]) =>
                Math.abs(file - centerFile) +
                Math.abs(rank - centerRank),
        ),
    );

    return Math.max(
        0,
        Math.min(100, ((7 - distance) / 7) * 100),
    );
}

// --------------------------------------------------
// 3. SQUARE CONTROL
// --------------------------------------------------

function getSquareControlWeight(
    square: Square,
): number {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]) - 1;

    const distance =
        Math.min(
            Math.abs(file - 3.5),
            Math.abs(file - 4.5),
        ) +
        Math.min(
            Math.abs(rank - 3.5),
            Math.abs(rank - 4.5),
        );

    return distance <= 2 ? 2 : 1;
}

// --------------------------------------------------
// 4. OUTPOSTS
// --------------------------------------------------

function isPieceOnOutpost(
    chess: Chess,
    square: Square,
    color: ActivityColor,
): boolean {
    const piece = chess.get(square);

    if (
        !piece ||
        piece.color !== color ||
        (piece.type !== "n" && piece.type !== "b")
    ) {
        return false;
    }

    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]);

    const isAdvanced =
        color === "w"
            ? rank >= 4 && rank <= 6
            : rank >= 3 && rank <= 5;

    if (!isAdvanced) return false;

    const ownPawns = getPawnCoordinates(chess, color);

    const enemyPawns = getPawnCoordinates(
        chess,
        color === "w" ? "b" : "w",
    );

    // A friendly pawn must support the outpost.
    const isSupported = ownPawns.some((pawn) => {
        const supportsSquare =
            color === "w"
                ? pawn.rank === rank - 1
                : pawn.rank === rank + 1;

        return (
            supportsSquare &&
            Math.abs(pawn.file - file) === 1
        );
    });

    if (!isSupported) return false;

    // An enemy pawn must not be able to challenge it.
    const canBeChallenged = enemyPawns.some((pawn) => {
        const attacksSquare =
            color === "w"
                ? pawn.rank === rank + 1
                : pawn.rank === rank - 1;

        return (
            attacksSquare &&
            Math.abs(pawn.file - file) === 1
        );
    });

    return !canBeChallenged;
}

// --------------------------------------------------
// COMPLETE PIECE ACTIVITY CALCULATION
// --------------------------------------------------

export function calculatePieceActivity(
    fen: string,
    color: ActivityColor,
): PieceActivityBreakdown {
    const chess = new Chess(fen);

    const pieces = getActivityPieces(chess, color);

    if (!pieces.length) {
        return {
            mobility: 0,
            squareControl: 0,
            centralization: 0,
            coordination: 0,
            outposts: 0,
            restriction: 0,
            total: 0,
        };
    }

    // ----------------------------------------------
    // 1. MOBILITY
    // ----------------------------------------------

    let mobilityTotal = 0;

    const mobilityBySquare = new Map<Square, number>();

    for (const piece of pieces) {
        const mobility = getPieceMobility(
            chess,
            piece.square,
            color,
        );

        mobilityBySquare.set(piece.square, mobility);

        const maximum =
            PIECE_MAX_MOBILITY[piece.type] ?? 1;

        mobilityTotal += Math.min(
            1,
            mobility / maximum,
        );
    }

    const mobility =
        (mobilityTotal / pieces.length) * 100;

    // ----------------------------------------------
    // 2. SQUARE CONTROL
    // ----------------------------------------------

    let controlledWeight = 0;
    let totalBoardWeight = 0;

    for (const file of FILES) {
        for (let rank = 1; rank <= 8; rank++) {
            const square = `${file}${rank}` as Square;

            const weight = getSquareControlWeight(square);

            totalBoardWeight += weight;

            if (chess.attackers(square, color).length > 0) {
                controlledWeight += weight;
            }
        }
    }

    const squareControl = Math.min(
        100,
        (controlledWeight / (totalBoardWeight * 0.42)) * 100,
    );

    // ----------------------------------------------
    // 3. CENTRALIZATION
    // ----------------------------------------------

    const centralization =
        pieces.reduce(
            (sum, piece) =>
                sum + getCentrality(piece.square),
            0,
        ) / pieces.length;

    // ----------------------------------------------
    // 4. COORDINATION
    // ----------------------------------------------

    let defendedPieces = 0;

    for (const piece of pieces) {
        const defenders = chess.attackers(
            piece.square,
            color,
        );

        if (defenders.length > 0) {
            defendedPieces++;
        }
    }

    const coordination =
        (defendedPieces / pieces.length) * 100;

    // ----------------------------------------------
    // 5. OUTPOSTS
    // ----------------------------------------------

    const minorPieces = pieces.filter(
        (piece) =>
            piece.type === "n" ||
            piece.type === "b",
    );

    const outpostCount = minorPieces.filter(
        (piece) =>
            isPieceOnOutpost(
                chess,
                piece.square,
                color,
            ),
    ).length;

    const outposts = minorPieces.length
        ? (outpostCount / minorPieces.length) * 100
        : 0;

    // ----------------------------------------------
    // 6. RESTRICTION
    // ----------------------------------------------

    let restrictedPieces = 0;

    for (const piece of pieces) {
        const mobility =
            mobilityBySquare.get(piece.square) ?? 0;

        if (mobility <= 1) {
            restrictedPieces++;
        }
    }

    const restriction =
        100 -
        (restrictedPieces / pieces.length) * 100;

    // ----------------------------------------------
    // WEIGHTED ACTIVITY SCORE
    // ----------------------------------------------

    const total =
        mobility * ACTIVITY_WEIGHTS.mobility / 100 +
        squareControl * ACTIVITY_WEIGHTS.squareControl / 100 +
        centralization * ACTIVITY_WEIGHTS.centralization / 100 +
        coordination * ACTIVITY_WEIGHTS.coordination / 100 +
        outposts * ACTIVITY_WEIGHTS.outposts / 100 +
        restriction * ACTIVITY_WEIGHTS.restriction / 100;

    return {
        mobility: Number(mobility.toFixed(2)),
        squareControl: Number(squareControl.toFixed(2)),
        centralization: Number(centralization.toFixed(2)),
        coordination: Number(coordination.toFixed(2)),
        outposts: Number(outposts.toFixed(2)),
        restriction: Number(restriction.toFixed(2)),
        total: Number(total.toFixed(2)),
    };
}

// --------------------------------------------------
// APPLY A MOVE AND GET THE RESULTING FEN
// --------------------------------------------------

function getFenAfterMove(
    fen: string,
    uci: string,
): string | null {
    const chess = new Chess(fen);

    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
        return null;
    }

    try {
        chess.move({
            from: uci.slice(0, 2) as Square,
            to: uci.slice(2, 4) as Square,
            ...(uci[4]
                ? {
                    promotion: uci[4] as
                        | "q"
                        | "r"
                        | "b"
                        | "n",
                }
                : {}),
        });

        return chess.fen();
    } catch {
        return null;
    }
}

// --------------------------------------------------
// COMPARE ACTUAL MOVE WITH STOCKFISH BEST MOVE
// --------------------------------------------------

export function isPieceActivityMistake({
    beforeFen,
    afterFen,
    bestMoveUci,
    color,
}: {
    beforeFen: string;
    afterFen: string;
    bestMoveUci: string;
    color: ActivityColor;
}): boolean {
    const bestMoveFen = getFenAfterMove(
        beforeFen,
        bestMoveUci,
    );

    if (!bestMoveFen) return false;

    const beforeActivity = calculatePieceActivity(
        beforeFen,
        color,
    );

    const actualActivity = calculatePieceActivity(
        afterFen,
        color,
    );

    const bestActivity = calculatePieceActivity(
        bestMoveFen,
        color,
    );

    const activityLossAgainstBest =
        bestActivity.total - actualActivity.total;

    const actualActivityDecline =
        beforeActivity.total - actualActivity.total;

    return (
        activityLossAgainstBest >= 8 &&
        (
            actualActivityDecline >= 3 ||
            activityLossAgainstBest >= 12
        )
    );
}
