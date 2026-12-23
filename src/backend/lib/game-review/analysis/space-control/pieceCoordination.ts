
import { Chess, SQUARES } from "chess.js";

import {
    buildLegalInfluenceMap,
    type SpaceColor,
} from "@/backend/lib/game-review/analysis/space-control/squareInfluence";

export interface PieceCoordinationResult {
    score: number;
    defendedPieces: number;
    connectedPairs: number;
    batteries: number;
    isolatedPieces: number;
}

interface PiecePosition {
    square: string;
    type: string;
    targets: Set<string>;
}

const clamp = (value: number): number =>
    Math.max(0, Math.min(100, value));

function aligned(
    first: string,
    second: string,
): boolean {
    const fileDistance = Math.abs(
        first.charCodeAt(0) - second.charCodeAt(0),
    );

    const rankDistance = Math.abs(
        Number(first[1]) - Number(second[1]),
    );

    return (
        fileDistance === 0 ||
        rankDistance === 0 ||
        fileDistance === rankDistance
    );
}

function hasClearLine(
    chess: Chess,
    first: string,
    second: string,
): boolean {
    if (!aligned(first, second)) return false;

    const fileStep = Math.sign(
        second.charCodeAt(0) - first.charCodeAt(0),
    );

    const rankStep = Math.sign(
        Number(second[1]) - Number(first[1]),
    );

    let file = first.charCodeAt(0) - 97 + fileStep;
    let rank = Number(first[1]) + rankStep;

    while (
        file !== second.charCodeAt(0) - 97 ||
        rank !== Number(second[1])
    ) {
        const square = `${String.fromCharCode(97 + file)}${rank}`;

        if (chess.get(square as Parameters<Chess["get"]>[0])) {
            return false;
        }

        file += fileStep;
        rank += rankStep;
    }

    return true;
}

function canFormBattery(
    firstType: string,
    secondType: string,
    firstSquare: string,
    secondSquare: string,
    chess: Chess,
): boolean {
    const pair = new Set([firstType, secondType]);

    const rookBattery =
        pair.has("r") && pair.has("q") &&
        (
            firstSquare[0] === secondSquare[0] ||
            firstSquare[1] === secondSquare[1]
        );

    const bishopBattery =
        pair.has("b") && pair.has("q") &&
        Math.abs(firstSquare.charCodeAt(0) - secondSquare.charCodeAt(0)) ===
        Math.abs(Number(firstSquare[1]) - Number(secondSquare[1]));

    return (
        (rookBattery || bishopBattery) &&
        hasClearLine(chess, firstSquare, secondSquare)
    );
}

export function analyzePieceCoordination(
    fen: string,
    color: SpaceColor,
): PieceCoordinationResult {
    const chess = new Chess(fen);
    const influence = buildLegalInfluenceMap(fen);

    const pieces: PiecePosition[] = SQUARES.flatMap((square) => {
        const piece = chess.get(square);

        if (!piece || piece.color !== color || piece.type === "k") {
            return [];
        }

        return [{
            square,
            type: piece.type,
            targets: influence.byColor[color].get(square) ?? new Set<string>(),
        }];
    });

    let defendedPieces = 0;
    let connectedPairs = 0;
    let batteries = 0;
    let piecesWithConnection = 0;

    for (const piece of pieces) {
        const defenders = chess.isAttacked(
            piece.square as Parameters<Chess["isAttacked"]>[0],
            color,
        ) ? 1 : 0;

        if (defenders > 0) defendedPieces++;
    }

    for (let i = 0; i < pieces.length; i++) {
        const first = pieces[i];

        if (!first) continue;

        let connected = false;

        for (let j = i + 1; j < pieces.length; j++) {
            const second = pieces[j];

            if (!second) continue;

            const sharedTargets = [...first.targets].some(
                (square) => second.targets.has(square),
            );

            const firstDefendsSecond =
                first.targets.has(second.square);

            const secondDefendsFirst =
                second.targets.has(first.square);

            if (
                sharedTargets ||
                firstDefendsSecond ||
                secondDefendsFirst
            ) {
                connectedPairs++;
                connected = true;
            }

            if (
                canFormBattery(
                    first.type,
                    second.type,
                    first.square,
                    second.square,
                    chess,
                )
            ) {
                batteries++;
                connected = true;
            }
        }

        if (connected) piecesWithConnection++;
    }

    const isolatedPieces = Math.max(
        0,
        pieces.length - piecesWithConnection,
    );

    const connectionRatio = pieces.length === 0
        ? 100
        : (piecesWithConnection / pieces.length) * 100;

    const defenseRatio = pieces.length === 0
        ? 100
        : (defendedPieces / pieces.length) * 100;

    const batteryBonus = clamp(batteries * 12);

    const score = clamp(
        connectionRatio * 0.50 +
        defenseRatio * 0.35 +
        batteryBonus * 0.15,
    );

    return {
        score: Number(score.toFixed(2)),
        defendedPieces,
        connectedPairs,
        batteries,
        isolatedPieces,
    };
}
