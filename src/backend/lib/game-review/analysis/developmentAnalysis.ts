
import { Chess, SQUARES } from "chess.js";

import type {
    DevelopmentAnalysis,
    DevelopmentSnapshot,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

type Color = "w" | "b";
type PieceType = "n" | "b" | "q" | "r" | "k";

interface TrackedPiece {
    id: string;
    color: Color;
    type: PieceType;
    originalSquare: string;
    moves: number;
}

interface PlayerDevelopmentState {
    color: Color;
    pieces: Map<string, TrackedPiece>;
    squareToPieceId: Map<string, string>;
    castled: boolean;
    kingMoved: boolean;
    repeatedPieceMoves: number;
    snapshots: DevelopmentSnapshot[];
    completionPly: number | null;
}

interface DevelopmentMetrics {
    score: number;
    minorPiecesDeveloped: number;
    minorPiecesAvailable: number;
    castled: boolean;
    rooksConnected: boolean;
    queenDeveloped: boolean;
    repeatedPieceMoves: number;
}

const clamp = (value: number): number =>
    Math.max(0, Math.min(100, value));

const round = (value: number): number =>
    Number(value.toFixed(2));

function findSquare(value: string) {
    return SQUARES.find((square) => square === value);
}

function createPlayerState(
    fen: string,
    color: Color,
): PlayerDevelopmentState {
    const chess = new Chess(fen);
    const pieces = new Map<string, TrackedPiece>();
    const squareToPieceId = new Map<string, string>();

    for (const square of SQUARES) {
        const piece = chess.get(square);

        if (
            !piece ||
            piece.color !== color ||
            !["n", "b", "q", "r", "k"].includes(piece.type)
        ) {
            continue;
        }

        const id = `${color}-${piece.type}-${square}`;

        pieces.set(id, {
            id,
            color,
            type: piece.type as PieceType,
            originalSquare: square,
            moves: 0,
        });

        squareToPieceId.set(square, id);
    }

    return {
        color,
        pieces,
        squareToPieceId,
        castled: false,
        kingMoved: false,
        repeatedPieceMoves: 0,
        snapshots: [],
        completionPly: null,
    };
}

function getAlivePieces(
    chess: Chess,
    state: PlayerDevelopmentState,
): TrackedPiece[] {
    const alive: TrackedPiece[] = [];

    for (const [square, id] of state.squareToPieceId) {
        const piece = chess.get(findSquare(square)!);
        const tracked = state.pieces.get(id);

        if (
            piece &&
            tracked &&
            piece.color === state.color
        ) {
            alive.push(tracked);
        }
    }

    return alive;
}

function getRookConnection(
    chess: Chess,
    state: PlayerDevelopmentState,
): boolean {
    const rooks = getAlivePieces(chess, state).filter(
        (piece) => piece.type === "r",
    );

    // A missing rook should not count against development.
    if (rooks.length < 2) {
        return true;
    }

    const rookSquares = rooks
        .map((rook) => {
            for (const [square, id] of state.squareToPieceId) {
                if (id === rook.id) return square;
            }

            return null;
        })
        .filter((square): square is string => square !== null);

    if (rookSquares.length < 2) return true;

    const [first, second] = rookSquares;

    if (first[1] !== second[1]) return false;

    const firstFile = first.charCodeAt(0);
    const secondFile = second.charCodeAt(0);

    const start = Math.min(firstFile, secondFile);
    const end = Math.max(firstFile, secondFile);

    for (let file = start + 1; file < end; file++) {
        const square = `${String.fromCharCode(file)}${first[1]}`;
        const parsedSquare = findSquare(square);

        if (parsedSquare && chess.get(parsedSquare)) {
            return false;
        }
    }

    return true;
}

function getQueenDevelopment(
    chess: Chess,
    state: PlayerDevelopmentState,
): {
    developed: boolean;
    score: number;
} {
    const queen = getAlivePieces(chess, state).find(
        (piece) => piece.type === "q",
    );

    if (!queen) {
        return { developed: false, score: 60 };
    }

    const square = [...state.squareToPieceId.entries()]
        .find(([, id]) => id === queen.id)?.[0];

    if (!square || queen.moves === 0) {
        return { developed: false, score: 60 };
    }

    return {
        developed: square !== queen.originalSquare,
        score: queen.moves > 1 ? 65 : 100,
    };
}

function getMetrics(
    chess: Chess,
    state: PlayerDevelopmentState,
): DevelopmentMetrics {
    const alive = getAlivePieces(chess, state);

    const minorPieces = alive.filter(
        (piece) => piece.type === "n" || piece.type === "b",
    );

    const developedMinorPieces = minorPieces.filter((piece) => {
        const square = [...state.squareToPieceId.entries()]
            .find(([, id]) => id === piece.id)?.[0];

        return (
            piece.moves > 0 &&
            square !== undefined &&
            square !== piece.originalSquare
        );
    });

    const minorPiecesAvailable = minorPieces.length;
    const minorPiecesDeveloped = developedMinorPieces.length;

    const minorDevelopment =
        minorPiecesAvailable === 0
            ? 100
            : (minorPiecesDeveloped / minorPiecesAvailable) * 100;

    const kingSafety = state.castled
        ? 100
        : state.kingMoved
            ? 55
            : 70;

    const rooksConnected = getRookConnection(chess, state);
    const rookScore = rooksConnected ? 100 : 0;

    const queen = getQueenDevelopment(chess, state);

    const efficiency = clamp(
        100 - state.repeatedPieceMoves * 20,
    );

    const score = clamp(
        minorDevelopment * 0.40 +
        kingSafety * 0.20 +
        rookScore * 0.15 +
        queen.score * 0.10 +
        efficiency * 0.15,
    );

    return {
        score: round(score),
        minorPiecesDeveloped,
        minorPiecesAvailable,
        castled: state.castled,
        rooksConnected,
        queenDeveloped: queen.developed,
        repeatedPieceMoves: state.repeatedPieceMoves,
    };
}

function moveTrackedPiece(
    state: PlayerDevelopmentState,
    from: string,
    to: string,
): void {
    const id = state.squareToPieceId.get(from);

    if (!id) return;

    const piece = state.pieces.get(id);

    if (!piece) return;

    if (piece.moves > 0) {
        state.repeatedPieceMoves++;
    }

    piece.moves++;

    state.squareToPieceId.delete(from);
    state.squareToPieceId.delete(to);
    state.squareToPieceId.set(to, id);

    if (piece.type === "k") {
        state.kingMoved = true;
    }
}

function applyMoveToTracker(
    state: PlayerDevelopmentState,
    from: string,
    to: string,
    color: Color,
): void {
    const kingSideCastle =
        from === (color === "w" ? "e1" : "e8") &&
        to === (color === "w" ? "g1" : "g8");

    const queenSideCastle =
        from === (color === "w" ? "e1" : "e8") &&
        to === (color === "w" ? "c1" : "c8");

    moveTrackedPiece(state, from, to);

    if (kingSideCastle || queenSideCastle) {
        state.castled = true;

        const rank = color === "w" ? "1" : "8";

        const rookFrom = kingSideCastle
            ? `h${rank}`
            : `a${rank}`;

        const rookTo = kingSideCastle
            ? `f${rank}`
            : `d${rank}`;

        moveTrackedPiece(state, rookFrom, rookTo);
    }
}

function captureSnapshot(
    chess: Chess,
    state: PlayerDevelopmentState,
    nodeId: string,
    ply: number,
): void {
    const metrics = getMetrics(chess, state);

    state.snapshots.push({
        nodeId,
        ply,
        score: metrics.score,
        minorPiecesDeveloped: metrics.minorPiecesDeveloped,
        minorPiecesAvailable: metrics.minorPiecesAvailable,
        castled: metrics.castled,
        rooksConnected: metrics.rooksConnected,
        queenDeveloped: metrics.queenDeveloped,
        repeatedPieceMoves: metrics.repeatedPieceMoves,
    });

    const allMinorsDeveloped =
        metrics.minorPiecesAvailable === 0 ||
        metrics.minorPiecesDeveloped === metrics.minorPiecesAvailable;

    if (
        state.completionPly === null &&
        allMinorsDeveloped
    ) {
        state.completionPly = ply;
    }
}

function finalize(
    state: PlayerDevelopmentState,
): DevelopmentAnalysis {
    const timeline = state.snapshots;
    const count = timeline.length;

    const latest = timeline.at(-1);

    const averageScore =
        count === 0
            ? 0
            : timeline.reduce((total, item) => total + item.score, 0) / count;

    return {
        score: round(averageScore),
        sampledPositions: count,
        completed: state.completionPly !== null,
        completionPly: state.completionPly,
        minorPiecesDeveloped: latest?.minorPiecesDeveloped ?? 0,
        minorPiecesAvailable: latest?.minorPiecesAvailable ?? 0,
        castled: latest?.castled ?? false,
        rooksConnected: latest?.rooksConnected ?? false,
        queenDeveloped: latest?.queenDeveloped ?? false,
        repeatedPieceMoves: latest?.repeatedPieceMoves ?? 0,
        timeline,
    };
}

export function analyzeGameDevelopment(
    mainline: MainlineData,
): {
    white: DevelopmentAnalysis;
    black: DevelopmentAnalysis;
} {
    const chess = new Chess(mainline.startingFen);

    const white = createPlayerState(mainline.startingFen, "w");
    const black = createPlayerState(mainline.startingFen, "b");

    captureSnapshot(chess, white, "root", 0);
    captureSnapshot(chess, black, "root", 0);

    for (const move of mainline.moves) {
        // Development is an opening / early-middlegame metric.
        // Stop after move 15 for each side.
        if (move.ply > 30) break;

        const from = findSquare(move.uci.slice(0, 2));
        const to = findSquare(move.uci.slice(2, 4));

        if (!from || !to) {
            throw new Error(`Invalid UCI move: ${move.uci}`);
        }

        const promotion = move.uci.slice(4, 5);

        const movingColor = chess.turn();

        const movingPiece = chess.get(from);

        if (!movingPiece) {
            throw new Error(`No piece found on ${from}.`);
        }

        const capturedPiece = chess.get(to);

        if (capturedPiece) {
            const capturedId =
                movingColor === "w"
                    ? black.squareToPieceId.get(to)
                    : white.squareToPieceId.get(to);

            if (capturedId) {
                const capturedState =
                    movingColor === "w" ? black : white;

                capturedState.squareToPieceId.delete(to);
            }
        }

        chess.move({
            from,
            to,
            ...(promotion ? { promotion } : {}),
        });

        applyMoveToTracker(
            movingColor === "w" ? white : black,
            from,
            to,
            movingColor,
        );

        captureSnapshot(chess, white, move.nodeId, move.ply);
        captureSnapshot(chess, black, move.nodeId, move.ply);
    }

    return {
        white: finalize(white),
        black: finalize(black),
    };
}
