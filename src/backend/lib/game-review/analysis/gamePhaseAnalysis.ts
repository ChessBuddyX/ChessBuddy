
import { Chess, type Square } from "chess.js";

import type {
    GamePhase,
} from "@/types/game-review";

// --------------------------------------------------
// MATERIAL PHASE
// --------------------------------------------------

export function getRemainingMaterialPhase(
    fen: string,
): number {
    const chess = new Chess(fen);
    const board = chess.board();

    const phaseValues: Record<string, number> = {
        q: 4,
        r: 2,
        b: 1,
        n: 1,
    };

    let phase = 0;

    for (const row of board) {
        for (const piece of row) {
            if (!piece) continue;

            phase += phaseValues[piece.type] ?? 0;
        }
    }

    return phase;
}

// --------------------------------------------------
// UNDEVELOPED MINOR PIECES
// --------------------------------------------------

export function getUndevelopedMinorPieces(
    fen: string,
): number {
    const chess = new Chess(fen);

    const startingSquares: Square[] = [
        "b1", "g1", "c1", "f1",
        "b8", "g8", "c8", "f8",
    ];

    let undeveloped = 0;

    for (const square of startingSquares) {
        const piece = chess.get(square);

        if (
            piece &&
            (piece.type === "n" || piece.type === "b")
        ) {
            undeveloped++;
        }
    }

    return undeveloped;
}

// --------------------------------------------------
// DETECT GAME PHASE
// --------------------------------------------------

export function detectGamePhase(
    fen: string,
    ply: number,
): GamePhase {
    const materialPhase = getRemainingMaterialPhase(fen);

    if (materialPhase <= 6) {
        return "endgame";
    }

    const undevelopedPieces =
        getUndevelopedMinorPieces(fen);

    if (ply <= 16) {
        return "opening";
    }

    if (
        ply <= 30 &&
        undevelopedPieces >= 3
    ) {
        return "opening";
    }

    return "middlegame";
}
