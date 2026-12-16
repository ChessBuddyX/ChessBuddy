
"use client";

import { useEffect, useState } from "react";
import { Chess, SQUARES, type Square } from "chess.js";
import Engine from "@/app/stockfish/engine";

export interface BrilliantVerification {
    requestKey: string;
    fen: string;
    verified: boolean;
    depth: number;
    evaluationCp: number | null;
    mate: number | null;
    bestDefense: string | null;
    defensiveLines: string[];
    tactical: {
        checks: number;
        captures: number;
        forcingMoves: number;
    };
    positional: {
        materialBalance: number;
        centerControl: number;
        kingPressure: number;
        legalMobility: number;
    };
}

interface UseBrilliantVerificationProps {
    fen: string;
    playedMove: string;
    candidateScoreMoverCp: number;
    color: "w" | "b";
    enabled: boolean;
}

interface VerifyBrilliantMoveProps {
    fen: string;
    playedMove: string;
    candidateScoreMoverCp: number;
    color: "w" | "b";
}

const WIN_K = 0.00368208;
const CP_CLAMP = 1000;

const PIECE_VALUES: Record<string, number> = {
    p: 1,
    n: 3,
    b: 3,
    r: 5,
    q: 9,
    k: 0,
};

const CENTER_SQUARES: Square[] = [
    "d4",
    "e4",
    "d5",
    "e5",
];

function expectedPoints(score: number): number {
    const clamped = Math.max(
        -CP_CLAMP,
        Math.min(CP_CLAMP, score),
    );

    return 1 / (1 + Math.exp(-WIN_K * clamped));
}

function getMaterialBalance(game: Chess): number {
    let balance = 0;

    for (const row of game.board()) {
        for (const piece of row) {
            if (!piece) continue;

            const value = PIECE_VALUES[piece.type];

            balance += piece.color === "w" ? value : -value;
        }
    }

    return balance;
}

function getPositionalMetrics(game: Chess) {
    let centerControl = 0;

    for (const square of CENTER_SQUARES) {
        if (game.isAttacked(square, "w")) {
            centerControl++;
        }

        if (game.isAttacked(square, "b")) {
            centerControl--;
        }
    }

    const board = game.board();

    const findKing = (
        color: "w" | "b",
    ): Square | null => {
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = board[rank][file];

                if (
                    piece?.type === "k" &&
                    piece.color === color
                ) {
                    return `${"abcdefgh"[file]}${8 - rank}` as Square;
                }
            }
        }

        return null;
    };

    const whiteKing = findKing("w");
    const blackKing = findKing("b");

    const countKingPressure = (
        kingSquare: Square | null,
        attacker: "w" | "b",
    ) => {
        if (!kingSquare) return 0;

        const kingFile = "abcdefgh".indexOf(
            kingSquare[0],
        );

        const kingRank = Number(kingSquare[1]);

        let pressure = 0;

        for (const square of SQUARES) {
            const file = "abcdefgh".indexOf(square[0]);
            const rank = Number(square[1]);

            const nearKing =
                Math.abs(file - kingFile) <= 1 &&
                Math.abs(rank - kingRank) <= 1;

            if (
                nearKing &&
                square !== kingSquare &&
                game.isAttacked(square, attacker)
            ) {
                pressure++;
            }
        }

        return pressure;
    };

    return {
        materialBalance: getMaterialBalance(game),
        centerControl,
        kingPressure:
            countKingPressure(whiteKing, "b") +
            countKingPressure(blackKing, "w"),
        legalMobility: game.moves().length,
    };
}

function analyzeTactics(fen: string, pv: string[]) {
    const game = new Chess(fen);

    let checks = 0;
    let captures = 0;

    for (const uci of pv) {
        if (uci.length < 4) break;

        try {
            const move = game.move({
                from: uci.slice(0, 2) as Square,
                to: uci.slice(2, 4) as Square,
                promotion: uci[4] ?? "q",
            });

            if (!move) break;

            if (game.isCheck()) checks++;
            if (move.isCapture()) captures++;
        } catch {
            break;
        }
    }

    return {
        checks,
        captures,
        forcingMoves: checks + captures,
    };
}

/**
 * Shared verification service.
 *
 * This is an ordinary async function, NOT a React hook.
 * It can be called from Game Review and from useEffect.
 */
export async function verifyBrilliantMove({
    fen,
    playedMove,
    candidateScoreMoverCp,
    color,
}: VerifyBrilliantMoveProps): Promise<BrilliantVerification | null> {
    const requestKey = [
        fen,
        playedMove,
        candidateScoreMoverCp,
        color,
    ].join("|");

    let engine: Engine | null = null;

    try {
        const game = new Chess(fen);

        const move = game.move({
            from: playedMove.slice(0, 2) as Square,
            to: playedMove.slice(2, 4) as Square,
            promotion: playedMove[4] ?? "q",
        });

        if (!move) return null;

        const afterFen = game.fen();
        const positional = getPositionalMetrics(game);

        engine = new Engine();

        const lines = await engine.analyzePosition(
            afterFen,
            20,
            5,
        );

        if (!lines.length) return null;

        const bestLine =
            lines.find((line) => line.multipv === 1) ??
            lines.reduce((best, line) =>
                (line.depth ?? 0) > (best.depth ?? 0)
                    ? line
                    : best,
            );

        if (!bestLine || !bestLine.depth) {
            return null;
        }

        const rawCp =
            bestLine.positionEvaluation !== undefined
                ? Number(bestLine.positionEvaluation)
                : null;

        const rawMate =
            bestLine.possibleMate !== undefined
                ? Number(bestLine.possibleMate)
                : null;

        if (
            (rawCp === null || !Number.isFinite(rawCp)) &&
            (rawMate === null || !Number.isFinite(rawMate))
        ) {
            return null;
        }

        /*
         * The opponent is to move after the played move.
         * Convert Stockfish's score to the original
         * mover's perspective.
         */
        const evaluationCp =
            rawMate !== null && Number.isFinite(rawMate)
                ? rawMate > 0
                    ? -10000
                    : rawMate < 0
                        ? 10000
                        : 0
                : rawCp !== null
                    ? -rawCp
                    : null;

        if (evaluationCp === null) return null;

        const candidateEP = expectedPoints(
            candidateScoreMoverCp,
        );

        const verifiedEP = expectedPoints(evaluationCp);

        const epLoss = Math.max(
            0,
            candidateEP - verifiedEP,
        );

        const pv =
            bestLine.pv
                ?.trim()
                .split(/\s+/)
                .filter(Boolean) ?? [];

        const tactical = analyzeTactics(afterFen, pv);

        const defensiveLines = lines
            .filter((line) => line.pv)
            .map((line) => line.pv!);

        return {
            requestKey,
            fen,
            verified: epLoss <= 0.04,
            depth: bestLine.depth,
            evaluationCp,
            mate:
                rawMate !== null &&
                Number.isFinite(rawMate)
                    ? -rawMate
                    : null,
            bestDefense: pv[0] ?? null,
            defensiveLines,
            tactical,
            positional,
        };
    } catch (error) {
        console.error(
            "Brilliant verification failed:",
            error,
        );

        return null;
    } finally {
        engine?.terminate();
    }
}

/**
 * React hook used by interactive move classification.
 */
export function useBrilliantVerification({
    fen,
    playedMove,
    candidateScoreMoverCp,
    color,
    enabled,
}: UseBrilliantVerificationProps) {
    const [result, setResult] =
        useState<BrilliantVerification | null>(null);

    const requestKey = [
        fen,
        playedMove,
        candidateScoreMoverCp,
        color,
        enabled,
    ].join("|");

    useEffect(() => {
        let cancelled = false;

        setResult(null);

        if (
            !enabled ||
            !fen ||
            !playedMove ||
            !Number.isFinite(candidateScoreMoverCp)
        ) {
            return;
        }

        void verifyBrilliantMove({
            fen,
            playedMove,
            candidateScoreMoverCp,
            color,
        }).then((verification) => {
            if (
                !cancelled &&
                verification
            ) {
                setResult({
                    ...verification,
                    requestKey,
                });
            }
        });

        return () => {
            cancelled = true;
        };
    }, [
        requestKey,
        fen,
        playedMove,
        candidateScoreMoverCp,
        color,
        enabled,
    ]);

    return result?.requestKey === requestKey
        ? result
        : null;
}
