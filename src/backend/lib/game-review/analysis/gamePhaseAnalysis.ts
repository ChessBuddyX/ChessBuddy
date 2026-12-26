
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
            piece.color === (square[1] === "1" ? "w" : "b") &&
            piece.type === ("bg".includes(square[0]) ? "n" : "b")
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
    const material = getRemainingMaterialPhase(fen);
    const fields = fen.split(" ");
    const queens = fields[0].match(/[Qq]/g)?.length ?? 0;
    const elapsed = Math.max(ply, Number(fields[5]) * 2 - (fields[1] === "w" ? 1 : 0));
    // Queenless positions transition earlier. Two lone queens also form an ending.
    if (material <= 6 || (!queens && material <= 9) ||
        (queens === 2 && material === 8)) return "endgame";

    const home = getUndevelopedMinorPieces(fen);
    if (elapsed <= 30 && material >= 16 &&
        (home >= 3 || (elapsed <= 16 && home >= 1 && material >= 20))) {
        return "opening";
    }
    return "middlegame";
}
