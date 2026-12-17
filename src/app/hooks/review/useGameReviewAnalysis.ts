
"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import Engine, {
    type EngineMessage,
} from "@/app/stockfish/engine";

import axios from "axios";
import { Chess } from "chess.js";

import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import type {
    ReviewJob,
    ReviewJobExecutionContext,
} from "@/backend/lib/review/reviewManager";

import {
    classifyMoveDetailed,
    type CandidateMove,
} from "@/app/hooks/chess/useMoveClassification";

import type {
    GameReviewMove,
    SaveGameReviewInput,
} from "@/types/game-review";

import type {
    VariationNode,
} from "@/types/chess/game";

import {
    getMainline,
    type MainlineData,
} from "@/backend/lib/games/getMainline";

import {
    identifyOpeningAtPosition,
} from "@/backend/lib/openings/identifyOpening";

// import {
//     verifyBrilliantMove,
// } from "@/app/hooks/chess/useBrilliantVerification";

// import {
//     isPotentialBrilliantSacrifice,
// } from "@/app/hooks/chess/useMoveClassification";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const ENGINE_VERSION = "stockfish-19-lite";
const ANALYSIS_VERSION = 1;

const REVIEW_DEPTH = 22;
const REVIEW_MULTIPV = 3;

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface EnginePosition {
    candidates: CandidateMove[];
    best: CandidateMove;
}

interface ReviewProgress {
    currentMove: number;
    totalMoves: number;
    percent: number;
    currentNodeId: string | null;
    phase:
    | "idle"
    | "analyzing"
    | "saving"
    | "completed";
}

interface UseGameReviewAnalysisOptions {
    gameId: string | null;
    nodes: Record<string, VariationNode>;
    enabled: boolean;
}

interface UseGameReviewAnalysisResult {
    progress: ReviewProgress;
    isAnalyzing: boolean;
    isQueued: boolean;
    error: string | null;
    job: ReviewJob | undefined;
    startAnalysis: () => Promise<void>;
    cancelAnalysis: () => void;
}

interface MainlineResult {
    data: MainlineData | null;
    error: string | null;
}

// --------------------------------------------------
// INITIAL STATE
// --------------------------------------------------

const INITIAL_PROGRESS: ReviewProgress = {
    currentMove: 0,
    totalMoves: 0,
    percent: 0,
    currentNodeId: null,
    phase: "idle",
};

// --------------------------------------------------
// MAINLINE SIGNATURE
// --------------------------------------------------

async function createMainlineSignature(
    signaturePayload: string,
): Promise<string> {
    const encoded = new TextEncoder().encode(
        signaturePayload,
    );

    const hash = await window.crypto.subtle.digest(
        "SHA-256",
        encoded,
    );

    return Array.from(new Uint8Array(hash))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

// --------------------------------------------------
// ENGINE HELPERS
// --------------------------------------------------

function parseNumber(
    value: string | undefined,
): number | null {
    if (value === undefined) return null;

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : null;
}

function getLineScore(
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

function toCandidateMoves(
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

function getComparableScore(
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

function getBestCandidate(
    candidates: CandidateMove[],
): CandidateMove | null {
    if (!candidates.length) return null;

    return [...candidates].sort(
        (a, b) =>
            getComparableScore(b.score, b.mate) -
            getComparableScore(a.score, a.mate),
    )[0];
}

function findPlayedCandidate(
    candidates: CandidateMove[],
    playedUci: string,
): CandidateMove | undefined {
    return candidates.find(
        (candidate) =>
            candidate.uci.toLowerCase() ===
            playedUci.toLowerCase(),
    );
}

async function analyzePosition(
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

function getTerminalPosition(
    fen: string,
    lastMoveUci: string,
): EnginePosition | null {
    const chess = new Chess(fen);

    if (!chess.isGameOver()) {
        return null;
    }

    const isCheckmate = chess.isCheckmate();

    // The side to move has been checkmated.
    // Scores are represented from that side's perspective.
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

// --------------------------------------------------
// ACCURACY HELPERS
// --------------------------------------------------

function winPercent(
    scoreCp: number,
    mate: number | null = null,
): number {
    // Scores are from the original mover's perspective.
    if (mate !== null) {
        return mate > 0 ? 100 : 0;
    }

    const cp = Math.max(
        -1000,
        Math.min(1000, scoreCp),
    );

    return 100 / (1 + Math.exp(-0.00368208 * cp));
}

function calculateMoveAccuracy(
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
        3.166924740191411 +
        1;

    return Number(
        Math.max(0, Math.min(100, accuracy)).toFixed(2),
    );
}

function standardDeviation(values: number[]): number {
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

function getVolatilityWeights(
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

function calculateGameAccuracy(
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

    if (!playerMoves.length) return 100;

    const totalWeight = playerMoves.reduce(
        (sum, move) => sum + move.weight,
        0,
    );

    const weightedMean =
        playerMoves.reduce(
            (sum, move) =>
                sum + move.accuracy * move.weight,
            0,
        ) / totalWeight;

    // Prevent division by zero for extremely poor moves.
    const harmonicMean =
        playerMoves.length /
        playerMoves.reduce(
            (sum, move) =>
                sum + 1 / Math.max(1, move.accuracy),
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
// REVIEW EXECUTOR
// --------------------------------------------------

async function executeGameReview(
    gameId: string,
    mainline: MainlineData,
    mainlineSignature: string,
    context: ReviewJobExecutionContext,
): Promise<void> {
    const { signal, onProgress } = context;

    // Every running review owns its own engine.
    const engine = new Engine();

    const handleAbort = () => {
        engine.stop();
        engine.terminate();
    };

    signal.addEventListener("abort", handleAbort);

    const throwIfCancelled = () => {
        if (signal.aborted) {
            throw new DOMException(
                "Review cancelled.",
                "AbortError",
            );
        }
    };

    try {
        throwIfCancelled();

        const totalMoves = mainline.moves.length;

        onProgress({
            currentMove: 0,
            totalMoves,
            percent: 0,
            currentNodeId: null,
            phase: "analyzing",
        });

        // ------------------------------------------
        // INITIAL POSITION
        // ------------------------------------------

        let beforePosition = await analyzePosition(
            engine,
            mainline.startingFen,
            REVIEW_DEPTH,
            REVIEW_MULTIPV,
        );

        throwIfCancelled();

        const reviewedMoves: GameReviewMove[] = [];

        const moveAccuracies: number[] = [];
        const moveColors: ("w" | "b")[] = [];

        const positionWinPercentsWhite: number[] = [];

        const startingTurn = new Chess(
            mainline.startingFen,
        ).turn();

        // Initial evaluation is from the starting side's perspective.
        const initialWinPercent = winPercent(
            beforePosition.best.score,
            beforePosition.best.mate,
        );

        positionWinPercentsWhite.push(
            startingTurn === "w"
                ? initialWinPercent
                : 100 - initialWinPercent,
        );

        // ------------------------------------------
        // ANALYZE EACH MAINLINE MOVE
        // ------------------------------------------

        for (
            let index = 0;
            index < totalMoves;
            index++
        ) {
            throwIfCancelled();

            const move = mainline.moves[index];

            onProgress({
                currentMove: index,
                totalMoves,
                percent: Math.round(
                    (index / totalMoves) * 100,
                ),
                currentNodeId: move.nodeId,
                phase: "analyzing",
            });

            // --------------------------------------
            // POSITION AFTER THE PLAYED MOVE
            // --------------------------------------

            const terminalPosition = getTerminalPosition(
                move.afterFen,
                move.uci,
            );

            const afterPosition =
                terminalPosition ??
                await analyzePosition(
                    engine,
                    move.afterFen,
                    REVIEW_DEPTH,
                    REVIEW_MULTIPV,
                );

            throwIfCancelled();

            const beforeBest = beforePosition.best;

            const afterScore = getLineScore({
                positionEvaluation: String(
                    afterPosition.best.score,
                ),
                possibleMate:
                    afterPosition.best.mate === null
                        ? undefined
                        : String(afterPosition.best.mate),
            });

            // Convert after-position score to the
            // original mover's perspective.
            const afterEvaluation = -afterScore.score;

            const afterMate =
                afterScore.mate === null
                    ? null
                    : -afterScore.mate;

            const beforeEvaluation = beforeBest.score;

            const candidates = [
                ...beforePosition.candidates,
            ];

            // --------------------------------------
            // FIND THE ACTUAL PLAYED MOVE
            // --------------------------------------

            let playedCandidate = findPlayedCandidate(
                candidates,
                move.uci,
            );

            if (!playedCandidate) {
                playedCandidate = {
                    uci: move.uci,
                    score: afterEvaluation,
                    mate: afterMate,
                    pv: [
                        move.uci,
                        ...afterPosition.best.pv,
                    ],
                };

                candidates.push(playedCandidate);
            }

            // --------------------------------------
            // CLASSIFY MOVE
            // --------------------------------------

            // --------------------------------------
            // INITIAL CLASSIFICATION
            // --------------------------------------

            const opening = identifyOpeningAtPosition(
                move.afterFen,
            );

            const isBookMove = opening !== null;

            const result = classifyMoveDetailed({
                fen: move.beforeFen,
                playedMove: move.uci,
                color: move.move.color,
                moves: candidates,
                beforeEvaluation,
                beforeMate: beforeBest.mate,
                afterEvaluation,
                afterMate,
                isBookMove,
                scorePerspective: "mover",
                brilliantVerification: null,
            });

            if (!result) {
                throw new Error(
                    `Could not classify move at ply ${move.ply}.`,
                );
            }

            // --------------------------------------
            // BRILLIANT SACRIFICE VERIFICATION
            // --------------------------------------

            // const isBrilliantCandidate =
            //     isPotentialBrilliantSacrifice(
            //         move.beforeFen,
            //         playedCandidate.pv,
            //         move.move.color,
            //         move.uci,
            //         playedCandidate.mate !== null,
            //     );

            // if (isBrilliantCandidate) {
            //     const verification = await verifyBrilliantMove({
            //         fen: move.beforeFen,
            //         playedMove: move.uci,
            //         candidateScoreMoverCp: playedCandidate.score,
            //         color: move.move.color,
            //     });

            //     throwIfCancelled();

            //     // Reclassify with the actual verification result.
            //     if (verification) {
            //         const verifiedResult = classifyMoveDetailed({
            //             fen: move.beforeFen,
            //             playedMove: move.uci,
            //             color: move.move.color,
            //             moves: candidates,
            //             beforeEvaluation,
            //             beforeMate: beforeBest.mate,
            //             afterEvaluation,
            //             afterMate,
            //             scorePerspective: "mover",
            //             brilliantVerification: verification,
            //         });

            //         if (verifiedResult) {
            //             result = verifiedResult;
            //         }
            //     }
            // }

            // --------------------------------------
            // MOVE ACCURACY
            // --------------------------------------

            const bestScore = beforePosition.best.score;
            const bestMate = beforePosition.best.mate;

            // The resulting position is evaluated from the opponent's POV.
            const playedScore = -afterPosition.best.score;

            const playedMate =
                afterPosition.best.mate === null
                    ? null
                    : -afterPosition.best.mate;

            const moveAccuracy = calculateMoveAccuracy(
                bestScore,
                bestMate,
                playedScore,
                playedMate,
            );

            moveAccuracies.push(moveAccuracy);
            moveColors.push(move.move.color);

            // Store every position evaluation from White's POV.
            // This is used for Lichess-style volatility weights.
            const afterWinPercent = winPercent(
                afterPosition.best.score,
                afterPosition.best.mate,
            );

            positionWinPercentsWhite.push(
                move.move.color === "w"
                    ? 100 - afterWinPercent
                    : afterWinPercent,
            );

            const bestWinPercent = winPercent(
                bestScore,
                bestMate,
            );

            const playedWinPercent = winPercent(
                playedScore,
                playedMate,
            );

            const expectedPointsLoss = Number(
                (
                    Math.max(
                        0,
                        bestWinPercent - playedWinPercent,
                    ) / 100
                ).toFixed(4),
            );

            // --------------------------------------
            // WHITE PERSPECTIVE EVALUATIONS
            // --------------------------------------

            const evaluationBeforeWhiteCp =
                move.move.color === "w"
                    ? beforeBest.score
                    : -beforeBest.score;

            const evaluationAfterWhiteCp =
                move.move.color === "w"
                    ? -afterPosition.best.score
                    : afterPosition.best.score;

            // --------------------------------------
            // SAVE REVIEWED MOVE LOCALLY
            // --------------------------------------

            reviewedMoves.push({
                nodeId: move.nodeId,
                ply: move.ply,
                classification: result.classification,
                evaluationBeforeWhiteCp,
                evaluationAfterWhiteCp,
                expectedPointsLoss,
                bestMoveUci: beforeBest.uci,
                bestLineUci: beforeBest.pv,
            });

            beforePosition = afterPosition;

            onProgress({
                currentMove: index + 1,
                totalMoves,
                percent: Math.round(
                    ((index + 1) / totalMoves) * 100,
                ),
                currentNodeId: move.nodeId,
                phase: "analyzing",
            });
        }

        throwIfCancelled();

        // ------------------------------------------
        // SAVE COMPLETED REVIEW
        // ------------------------------------------

        onProgress({
            currentMove: totalMoves,
            totalMoves,
            percent: 100,
            currentNodeId:
                mainline.moves.at(-1)?.nodeId ?? null,
            phase: "saving",
        });

        const reviewPayload: SaveGameReviewInput = {
            engineVersion: ENGINE_VERSION,
            analysisVersion: ANALYSIS_VERSION,
            depth: REVIEW_DEPTH,
            multiPV: REVIEW_MULTIPV,

            whiteAccuracy: calculateGameAccuracy(
                moveAccuracies,
                moveColors,
                positionWinPercentsWhite,
                "w",
            ),

            blackAccuracy: calculateGameAccuracy(
                moveAccuracies,
                moveColors,
                positionWinPercentsWhite,
                "b",
            ),

            moves: reviewedMoves,
        };

        await axios.post(
            `/api/games/${gameId}/review`,
            {
                ...reviewPayload,
                mainlineSignature,
            },
            {
                signal,
            },
        );

        throwIfCancelled();

        onProgress({
            currentMove: totalMoves,
            totalMoves,
            percent: 100,
            currentNodeId:
                mainline.moves.at(-1)?.nodeId ?? null,
            phase: "completed",
        });
    } finally {
        signal.removeEventListener("abort", handleAbort);
        engine.terminate();
    }
}

// --------------------------------------------------
// MAIN HOOK
// --------------------------------------------------

export function useGameReviewAnalysis({
    gameId,
    nodes,
    enabled,
}: UseGameReviewAnalysisOptions): UseGameReviewAnalysisResult {
    const {
        jobs,
        enqueueReview,
        cancelReview,
    } = useReviewManager();

    const [signatureResult, setSignature] = useState<{
        gameId: string;
        mainline: NonNullable<typeof mainlineResult.data>;
        value: string;
    } | null>(
        null,
    );

    const [error, setError] = useState<string | null>(
        null,
    );

    // --------------------------------------------------
    // EXTRACT MAINLINE
    // --------------------------------------------------

    const mainlineResult = useMemo<MainlineResult>(
        () => {
            try {
                return {
                    data: getMainline(nodes),
                    error: null,
                };
            } catch (err) {
                return {
                    data: null,
                    error:
                        err instanceof Error
                            ? err.message
                            : "Could not extract game mainline.",
                };
            }
        },
        [nodes],
    );

    const mainline = mainlineResult.data;

    // --------------------------------------------------
    // CALCULATE SIGNATURE
    // --------------------------------------------------

    useEffect(() => {
        if (!mainline || !gameId) {
            return;
        }

        let active = true;

        void createMainlineSignature(
            mainline.signaturePayload,
        ).then((value) => {
            if (active) {
                setSignature({ gameId, mainline, value });
            }
        }).catch((err) => {
            if (active) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Could not identify the game mainline.",
                );
            }
        });

        return () => {
            active = false;
        };
    }, [gameId, mainline]);

    const signature =
        signatureResult?.gameId === gameId &&
            signatureResult.mainline === mainline
            ? signatureResult.value
            : null;

    // --------------------------------------------------
    // FIND THIS GAME'S GLOBAL JOB
    // --------------------------------------------------

    const job = useMemo(() => {
        if (!gameId || !signature) return undefined;

        return jobs.find(
            (item) =>
                item.gameId === gameId &&
                item.mainlineSignature === signature,
        );
    }, [jobs, gameId, signature]);

    const isQueued = job?.status === "queued";
    const isAnalyzing = job?.status === "running";

    // --------------------------------------------------
    // MAP MANAGER PROGRESS TO THE REVIEW UI
    // --------------------------------------------------

    const progress = useMemo<ReviewProgress>(() => {
        if (!job) return INITIAL_PROGRESS;

        const phase =
            job.progress.phase === "queued"
                ? "idle"
                : job.progress.phase;

        return {
            currentMove: job.progress.currentMove,
            totalMoves: job.progress.totalMoves,
            percent: job.progress.percent,
            currentNodeId: job.progress.currentNodeId,
            phase,
        };
    }, [job]);

    // --------------------------------------------------
    // START ANALYSIS
    // --------------------------------------------------

    const startAnalysis = useCallback(async () => {
        if (!gameId || !enabled) return;

        if (!mainline) {
            setError(
                mainlineResult.error ??
                "Game mainline is not available.",
            );
            return;
        }

        if (!mainline.moves.length) {
            setError("There are no moves to review.");
            return;
        }

        if (!signature) {
            setError(
                "The game is still being prepared for review. Please try again.",
            );
            return;
        }

        if (
            job?.status === "queued" ||
            job?.status === "running"
        ) {
            return;
        }

        setError(null);

        enqueueReview({
            gameId,
            mainlineSignature: signature,
            totalMoves: mainline.moves.length,
            execute: (context) =>
                executeGameReview(
                    gameId,
                    mainline,
                    signature,
                    context,
                ),
        });
    }, [
        gameId,
        enabled,
        mainline,
        mainlineResult.error,
        signature,
        job,
        enqueueReview,
    ]);

    // --------------------------------------------------
    // CANCEL ANALYSIS
    // --------------------------------------------------

    const cancelAnalysis = useCallback(() => {
        if (!job) return;

        if (
            job.status === "queued" ||
            job.status === "running"
        ) {
            cancelReview(job.id);
        }
    }, [job, cancelReview]);

    // --------------------------------------------------
    // RETURN
    // --------------------------------------------------

    return {
        progress,
        isAnalyzing,
        isQueued,
        error: error ?? job?.error ?? null,
        job,
        startAnalysis,
        cancelAnalysis,
    };
}
