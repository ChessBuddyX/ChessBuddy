
"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import Engine, {
    type EngineMessage,
} from "@/app/stockfish/engine";
import { Chess } from "chess.js";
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
    saveReview: (
        data: SaveGameReviewInput,
    ) => Promise<unknown>;
}

interface UseGameReviewAnalysisResult {
    progress: ReviewProgress;
    isAnalyzing: boolean;
    error: string | null;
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
// MAIN HOOK
// --------------------------------------------------

export function useGameReviewAnalysis({
    gameId,
    nodes,
    enabled,
    saveReview,
}: UseGameReviewAnalysisOptions): UseGameReviewAnalysisResult {
    const [progress, setProgress] =
        useState<ReviewProgress>(INITIAL_PROGRESS);

    const [isAnalyzing, setIsAnalyzing] =
        useState(false);

    const [error, setError] =
        useState<string | null>(null);

    const engineRef = useRef<Engine | null>(null);

    const activeRunRef = useRef(false);
    const completedRunRef = useRef<string | null>(null);

    const runIdRef = useRef(0);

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

    const runKey = useMemo(
        () =>
            JSON.stringify({
                gameId,
                signaturePayload:
                    mainline?.signaturePayload ?? null,
            }),
        [gameId, mainline?.signaturePayload],
    );

    // --------------------------------------------------
    // CANCELLATION
    // --------------------------------------------------

    const cancelAnalysis = useCallback(() => {
        runIdRef.current += 1;

        engineRef.current?.stop();
        engineRef.current?.terminate();

        engineRef.current = null;

        activeRunRef.current = false;

        setIsAnalyzing(false);
    }, []);

    // --------------------------------------------------
    // START ANALYSIS
    // --------------------------------------------------

    const startAnalysis = useCallback(async () => {
        if (!gameId || !enabled) return;

        if (activeRunRef.current) return;

        if (completedRunRef.current === runKey) return;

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

        const runId = ++runIdRef.current;

        const isCancelled = () =>
            runIdRef.current !== runId;

        activeRunRef.current = true;

        setError(null);
        setIsAnalyzing(true);

        setProgress({
            currentMove: 0,
            totalMoves: mainline.moves.length,
            percent: 0,
            currentNodeId: null,
            phase: "analyzing",
        });

        const engine = new Engine();

        engineRef.current = engine;

        try {
            // ------------------------------------------
            // INITIAL POSITION
            // ------------------------------------------

            let beforePosition = await analyzePosition(
                engine,
                mainline.startingFen,
                REVIEW_DEPTH,
                REVIEW_MULTIPV,
            );

            if (isCancelled()) return;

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
                index < mainline.moves.length;
                index++
            ) {
                if (isCancelled()) return;

                const move = mainline.moves[index];

                const totalMoves = mainline.moves.length;

                setProgress({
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
    if (isCancelled()) return;

                if (isCancelled()) return;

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
const opening = identifyOpeningAtPosition(move.afterFen);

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
    isEngineComplete: true,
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

//     if (isCancelled()) return;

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
//             isEngineComplete: true,
//         });

//         if (verifiedResult) {
//             result = verifiedResult;
//         }
//     }
// }

// MOVE ACCURACY
// ------------------------------------------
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

const bestWinPercent = winPercent(bestScore, bestMate);
const playedWinPercent = winPercent(playedScore, playedMate);

const expectedPointsLoss = Number(
    (
        Math.max(0, bestWinPercent - playedWinPercent) / 100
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
                    expectedPointsLoss: expectedPointsLoss,
                    bestMoveUci: beforeBest.uci,
                    bestLineUci: beforeBest.pv,
                });

                beforePosition = afterPosition;

                setProgress({
                    currentMove: index + 1,
                    totalMoves,
                    percent: Math.round(
                        ((index + 1) / totalMoves) * 100,
                    ),
                    currentNodeId: move.nodeId,
                    phase: "analyzing",
                });
            }

            if (isCancelled()) return;

            // ------------------------------------------
            // SAVE COMPLETED REVIEW
            // ------------------------------------------

            setProgress((current) => ({
                ...current,
                phase: "saving",
            }));

           await saveReview({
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
});

            if (isCancelled()) return;

            completedRunRef.current = runKey;

            setProgress({
                currentMove: mainline.moves.length,
                totalMoves: mainline.moves.length,
                percent: 100,
                currentNodeId:
                    mainline.moves.at(-1)?.nodeId ?? null,
                phase: "completed",
            });

        } catch (err) {
            if (isCancelled()) return;

            console.error(
                "GAME REVIEW ANALYSIS ERROR:",
                err,
            );

            setError(
                err instanceof Error
                    ? err.message
                    : "Game review analysis failed.",
            );

            setProgress((current) => ({
                ...current,
                phase: "idle",
            }));

        } finally {
            engine.terminate();

            if (engineRef.current === engine) {
                engineRef.current = null;
            }

            if (!isCancelled()) {
                activeRunRef.current = false;
                setIsAnalyzing(false);
            }
        }
    }, [
        gameId,
        enabled,
        runKey,
        mainline,
        mainlineResult.error,
        saveReview,
    ]);

    // --------------------------------------------------
    // KEEP THE LATEST START FUNCTION
    // --------------------------------------------------

    const startAnalysisRef = useRef(startAnalysis);

    useEffect(() => {
        startAnalysisRef.current = startAnalysis;
    }, [startAnalysis]);

    // --------------------------------------------------
    // AUTOMATIC ANALYSIS
    // --------------------------------------------------

    useEffect(() => {
        if (!enabled || !gameId) return;

        const startTimer = setTimeout(() => {
            void startAnalysisRef.current();
        }, 0);

        return () => {
            clearTimeout(startTimer);
            cancelAnalysis();
        };
    }, [
        enabled,
        gameId,
        runKey,
        cancelAnalysis,
    ]);

    // --------------------------------------------------
    // RETURN
    // --------------------------------------------------

    return {
        progress,
        isAnalyzing,
        error,
        startAnalysis,
        cancelAnalysis,
    };
}
