
import Engine, {
    type EngineMessage,
} from "@/app/stockfish/engine";

import { Chess } from "chess.js";

import type {
    CandidateMove,
} from "@/app/hooks/chess/useMoveClassification";

import type {
    EnginePosition,
} from "../types";

// --------------------------------------------------
// PARSE ENGINE VALUES
// --------------------------------------------------

export function parseNumber(
    value: string | undefined,
): number | null {
    if (value === undefined) return null;

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : null;
}

// --------------------------------------------------
// ENGINE LINE SCORE
// --------------------------------------------------

export function getLineScore(
    line: Pick<
        EngineMessage,
        "positionEvaluation" | "possibleMate"
    >,
): {
    score: number;
    mate: number | null;
} {
    const cp = parseNumber(line.positionEvaluation) ?? 0;
    const mate = parseNumber(line.possibleMate);

    return {
        score: cp,
        mate,
    };
}

// --------------------------------------------------
// CONVERT ENGINE LINES
// --------------------------------------------------

export function toCandidateMoves(
    lines: EngineMessage[],
): CandidateMove[] {
    return lines
        .filter((line) => line.pv || line.bestMove)
        .map((line) => {
            const pv =
                line.pv
                    ?.trim()
                    .split(/\s+/)
                    .filter(Boolean) ?? [];

            const uci = pv[0] ?? line.bestMove;

            if (!uci) return null;

            const { score, mate } = getLineScore(line);

            return {
                uci,
                score,
                mate,
                pv: pv.length ? pv : [uci],
            } satisfies CandidateMove;
        })
        .filter(
            (move): move is CandidateMove =>
                move !== null,
        );
}

// --------------------------------------------------
// COMPARE ENGINE SCORES
// --------------------------------------------------

export function getComparableScore(
    score: number,
    mate: number | null,
): number {
    if (mate !== null) {
        return mate > 0
            ? 100000 - mate
            : -100000 - mate;
    }

    return score;
}

// --------------------------------------------------
// BEST CANDIDATE
// --------------------------------------------------

export function getBestCandidate(
    candidates: CandidateMove[],
): CandidateMove | null {
    if (!candidates.length) return null;

    return [...candidates].sort(
        (a, b) =>
            getComparableScore(b.score, b.mate) -
            getComparableScore(a.score, a.mate),
    )[0];
}

// --------------------------------------------------
// FIND PLAYED MOVE
// --------------------------------------------------

export function findPlayedCandidate(
    candidates: CandidateMove[],
    playedUci: string,
): CandidateMove | undefined {
    return candidates.find(
        (candidate) =>
            candidate.uci.toLowerCase() ===
            playedUci.toLowerCase(),
    );
}

// --------------------------------------------------
// ANALYZE POSITION
// --------------------------------------------------

export async function analyzePosition(
    engine: Engine,
    fen: string,
    depth: number,
    multiPV: number,
): Promise<EnginePosition> {
    const lines = await engine.analyzePosition(
        fen,
        depth,
        multiPV,
    );

    const candidates = toCandidateMoves(lines);
    const best = getBestCandidate(candidates);

    if (!best) {
        throw new Error(
            `Stockfish returned no usable analysis for position: ${fen}`,
        );
    }

    return {
        candidates,
        best,
    };
}

// --------------------------------------------------
// TERMINAL POSITION
// --------------------------------------------------

export function getTerminalPosition(
    fen: string,
    lastMoveUci: string,
): EnginePosition | null {
    const chess = new Chess(fen);

    if (!chess.isGameOver()) {
        return null;
    }

    const isCheckmate = chess.isCheckmate();

    const score = isCheckmate ? -10000 : 0;
    const mate = isCheckmate ? -1 : null;

    return {
        candidates: [],
        best: {
            uci: lastMoveUci,
            score,
            mate,
            pv: [],
        },
    };
}
