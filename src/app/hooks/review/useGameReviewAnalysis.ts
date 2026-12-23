
"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import Engine from "@/app/stockfish/engine";

import axios from "axios";
import { Chess } from "chess.js";

import { useReviewManager } from "@/app/providers/ReviewManagerProvider";

import {
    createPieceActivityAccumulator,
    addPieceActivitySample,
    finalizePieceActivity,
    type PieceActivityAccumulator,
} from "@/backend/lib/game-review/analysis/pieceActivityAnalysis";
import {
  analyzeGameSpaceControl,
} from "@/backend/lib/game-review/analysis/space-control/spaceControlAnalysis";

import {
  analyzeGameDevelopment,
} from "@/backend/lib/game-review/analysis/developmentAnalysis";
import {
    createTacticalPlayAccumulator,
    addTacticalPlaySample,
    finalizeTacticalPlay,
        TACTICAL_OPPONENT_ERROR_THRESHOLD,
} from "@/backend/lib/game-review/analysis/tactical-play/tacticalPlayAnalysis";

import {
    detectGamePhase,
} from "@/backend/lib/game-review/analysis/gamePhaseAnalysis";

import {
    createPawnStructureSnapshot,
} from "@/backend/lib/game-review/analysis/pawnStructureAnalysis";

import {
    createGameAnalysisBreakdown,
} from "@/backend/lib/game-review/analysis/gameAnalysisBreakdown";

import {
    createCriticalMoment,
} from "@/backend/lib/game-review/criticalMoments/criticalMomentAnalysis";

import {
    buildCriticalMomentExplanationRequest,
} from "@/backend/lib/game-review/criticalMoments/criticalMomentExplanation";

import {
    analyzePosition,
    getLineScore,
    getTerminalPosition,
    findPlayedCandidate,
} from "@/backend/lib/game-review/engine/engineHelpers";

import {
    winPercent,
    calculateMoveAccuracy,
    calculateGameAccuracy,
    calculatePhaseAccuracy,
} from "@/backend/lib/game-review/engine/accuracy";

import {
    classifyMoveDetailed,
} from "@/app/hooks/chess/useMoveClassification";

import type {
} from "@/app/hooks/chess/useMoveClassification";

import type {
    GameReviewMove,

    CriticalMoment,
    MoveClassification,
    SaveGameReviewInput,
} from "@/types/game-review";

import type {
    ExplainMoveRequest,
} from "@/backend/ai/validation/moveExplanation-validation";

import type {
    ReviewJob,
    ReviewJobExecutionContext,
} from "@/backend/lib/game-review/reviewManager";
import {createMainlineSignature} from "@/backend/lib/game-review/mainlineSignature"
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

import type {
    MoveAccuracyRecord,
    PhaseAccuracyInput,
} from "@/backend/lib/game-review/types";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

import {
    ENGINE_VERSION,
    ANALYSIS_VERSION,
    REVIEW_DEPTH,
    REVIEW_MULTIPV,
    MAX_CRITICAL_MOMENTS,
    PAWN_SNAPSHOT_INTERVAL,
} from "@/backend/lib/game-review/config";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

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

type ReviewSavePayload = Omit<
    SaveGameReviewInput,
    "whitePhases" | "blackPhases"
> & {
    whitePhases: PhaseAccuracyInput;
    blackPhases: PhaseAccuracyInput;
};

interface PendingCriticalMoment {
    moment: CriticalMoment;
    explanationRequest: ExplainMoveRequest;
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
// REVIEW EXECUTOR
// --------------------------------------------------

async function executeGameReview(
    gameId: string,
    mainline: MainlineData,
    mainlineSignature: string,
    context: ReviewJobExecutionContext,
): Promise<void> {
    const { signal, onProgress } = context;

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
        const spaceControl = analyzeGameSpaceControl(mainline);

const development = analyzeGameDevelopment(mainline);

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

        // ------------------------------------------
        // REVIEW DATA
        // ------------------------------------------

        const reviewedMoves: GameReviewMove[] = [];

        const moveAccuracies: number[] = [];
        const moveColors: ("w" | "b")[] = [];

        const positionWinPercentsWhite: number[] = [];

        const accuracyRecords: MoveAccuracyRecord[] = [];

        const pendingCriticalMoments: PendingCriticalMoment[] = [];

        const pawnStructures = [];

        // ------------------------------------------
        // PIECE ACTIVITY ACCUMULATORS
        // ------------------------------------------

        const whitePieceActivityAccumulator: PieceActivityAccumulator =
            createPieceActivityAccumulator();

        const blackPieceActivityAccumulator: PieceActivityAccumulator =
            createPieceActivityAccumulator();

        // ------------------------------------------
        // TACTICAL PLAY ACCUMULATOR
        // ------------------------------------------

        const tacticalPlayAccumulator =
            createTacticalPlayAccumulator();
        let opponentMadeTacticalError = false;

        // ------------------------------------------
        // INITIAL POSITION WIN PERCENTAGE
        // ------------------------------------------

        const startingTurn = new Chess(
            mainline.startingFen,
        ).turn();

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
        // INITIAL PIECE ACTIVITY
        // ------------------------------------------

        addPieceActivitySample(
            whitePieceActivityAccumulator,
            mainline.startingFen,
            "w",
        );

        addPieceActivitySample(
            blackPieceActivityAccumulator,
            mainline.startingFen,
            "b",
        );

        // ------------------------------------------
        // INITIAL PAWN STRUCTURE
        // ------------------------------------------

        pawnStructures.push(
            createPawnStructureSnapshot(
                "root",
                0,
                mainline.startingFen,
            ),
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
            // POSITION AFTER PLAYED MOVE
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

            // --------------------------------------
            // GAME-WIDE PIECE ACTIVITY
            // --------------------------------------

            addPieceActivitySample(
                whitePieceActivityAccumulator,
                move.afterFen,
                "w",
            );

            addPieceActivitySample(
                blackPieceActivityAccumulator,
                move.afterFen,
                "b",
            );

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
            // FIND PLAYED MOVE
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
            // GAME PHASE
            // --------------------------------------

            const phase = detectGamePhase(
                move.beforeFen,
                move.ply,
            );

            // --------------------------------------
            // BOOK MOVE DETECTION
            // --------------------------------------

            const opening = identifyOpeningAtPosition(
                move.afterFen,
            );

            const isBookMove = opening !== null;

            // --------------------------------------
            // MOVE CLASSIFICATION
            // --------------------------------------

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
            // MOVE ACCURACY
            // --------------------------------------

            const bestScore = beforePosition.best.score;
            const bestMate = beforePosition.best.mate;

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

            accuracyRecords.push({
                accuracy: moveAccuracy,
                color: move.move.color,
                phase,
            });

            // --------------------------------------
            // POSITION WIN PERCENTAGES
            // --------------------------------------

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
            // TACTICAL PLAY ANALYSIS
            // --------------------------------------

            addTacticalPlaySample(
    tacticalPlayAccumulator,
    {
        fen: move.beforeFen,
        ply: move.ply,
        color: move.move.color,

        bestMoveUci: beforeBest.uci,
        bestLineUci: beforeBest.pv,

        playedMoveUci: move.uci,

        bestScore,
        bestMate,

        playedScore,
        playedMate,

        classification: result.classification,

        expectedPointsLoss,

        opponentMadeTacticalError,
    },
);
// The current move may have created a tactical
// punishment opportunity for the opponent.
//
// This signal is consumed by the next move's
// tactical analysis.
opponentMadeTacticalError =
    expectedPointsLoss >= TACTICAL_OPPONENT_ERROR_THRESHOLD;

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
            // SAVE REVIEWED MOVE
            // --------------------------------------

            reviewedMoves.push({
                nodeId: move.nodeId,
                ply: move.ply,
                classification: result.classification,
                phase,
                evaluationBeforeWhiteCp,
                evaluationAfterWhiteCp,
                expectedPointsLoss,
                bestMoveUci: beforeBest.uci,
                bestLineUci: beforeBest.pv,
            });

            // --------------------------------------
            // CRITICAL MOMENT DETECTION
            // --------------------------------------

            const criticalMoment = createCriticalMoment(
                move,
                result.classification,
                evaluationBeforeWhiteCp,
                evaluationAfterWhiteCp,
                expectedPointsLoss,
            );

            if (criticalMoment) {
                const explanationRequest =
                    buildCriticalMomentExplanationRequest({
                        move,
                        classification: result.classification,
                        afterPosition,
                        previousMoves: mainline.moves
                            .slice(0, index)
                            .map((item) => item.move.san),
                    });

                pendingCriticalMoments.push({
                    moment: criticalMoment,
                    explanationRequest,
                });
            }

            // --------------------------------------
            // PAWN STRUCTURE SNAPSHOTS
            // --------------------------------------

            const shouldCapturePawnStructure =
                (index + 1) % PAWN_SNAPSHOT_INTERVAL === 0 ||
                index === totalMoves - 1 ||
                criticalMoment !== null;

            if (shouldCapturePawnStructure) {
                pawnStructures.push(
                    createPawnStructureSnapshot(
                        move.nodeId,
                        move.ply,
                        move.afterFen,
                    ),
                );
            }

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
        // SELECT CRITICAL MOMENTS
        // ------------------------------------------

        const selectedCriticalMomentCandidates = [
            ...pendingCriticalMoments,
        ]
            .sort((a, b) => {
                const severity = (
                    classification: MoveClassification | undefined,
                ) => {
                    switch (classification) {
                        case "blunder":
                            return 4;
                        case "mistake":
                            return 3;
                        case "inaccuracy":
                            return 2;
                        default:
                            return 1;
                    }
                };

                return (
                    severity(b.moment.classification) -
                    severity(a.moment.classification)
                );
            })
            .slice(0, MAX_CRITICAL_MOMENTS)
            .sort((a, b) => a.moment.ply - b.moment.ply);

        // ------------------------------------------
        // AI COACH EXPLANATIONS
        // ------------------------------------------

        const selectedCriticalMoments: CriticalMoment[] = [];

        for (const candidate of selectedCriticalMomentCandidates) {
            throwIfCancelled();

            let reason = candidate.moment.reason;

            try {
                const response = await axios.post(
                    "/api/games/explain-move",
                    candidate.explanationRequest,
                    { signal },
                );

                const verdict = response.data?.explanation?.verdict;

                if (
                    typeof verdict === "string" &&
                    verdict.trim().length > 0
                ) {
                    reason = verdict.trim();
                }
            } catch (error) {
                throwIfCancelled();

                console.error(
                    `AI Coach explanation failed for ply ${candidate.moment.ply}:`,
                    error,
                );
            }

            selectedCriticalMoments.push({
                ...candidate.moment,
                reason,
            });
        }

        throwIfCancelled();

        // ------------------------------------------
        // PHASE ACCURACY
        // ------------------------------------------

        const whitePhases = calculatePhaseAccuracy(
            accuracyRecords,
            positionWinPercentsWhite,
            "w",
        );

        const blackPhases = calculatePhaseAccuracy(
            accuracyRecords,
            positionWinPercentsWhite,
            "b",
        );

        // ------------------------------------------
        // FINALIZE PIECE ACTIVITY
        // ------------------------------------------

        const whitePieceActivity = finalizePieceActivity(
            whitePieceActivityAccumulator,
        );

        const blackPieceActivity = finalizePieceActivity(
            blackPieceActivityAccumulator,
        );

        // ------------------------------------------
        // FINALIZE TACTICAL PLAY
        // ------------------------------------------

        const whiteTacticalPlay = finalizeTacticalPlay(
            tacticalPlayAccumulator,
            "w",
        );

        const blackTacticalPlay = finalizeTacticalPlay(
            tacticalPlayAccumulator,
            "b",
        );

        // ------------------------------------------
        // BUILD PLAYER ANALYSIS
        // ------------------------------------------

        const whiteAnalysis = createGameAnalysisBreakdown(
  whitePieceActivity,
  whiteTacticalPlay,
  spaceControl.white,
  development.white,
);

const blackAnalysis = createGameAnalysisBreakdown(
  blackPieceActivity,
  blackTacticalPlay,
  spaceControl.black,
  development.black,
);

        // ------------------------------------------
        // SAVE REVIEW
        // ------------------------------------------

        onProgress({
            currentMove: totalMoves,
            totalMoves,
            percent: 100,
            currentNodeId:
                mainline.moves.at(-1)?.nodeId ?? null,
            phase: "saving",
        });

        const reviewPayload: ReviewSavePayload = {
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

            whitePhases,
            blackPhases,

            whiteAnalysis,
            blackAnalysis,

            moves: reviewedMoves,

            pawnStructures,

            criticalMoments: selectedCriticalMoments,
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
        mainline: MainlineData;
        value: string;
    } | null>(null);

    const [error, setError] = useState<string | null>(
        null,
    );

    // ----------------------------------------------
    // EXTRACT MAINLINE
    // ----------------------------------------------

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

    // ----------------------------------------------
    // CALCULATE SIGNATURE
    // ----------------------------------------------

    useEffect(() => {
        if (!mainline || !gameId) {
            return;
        }

        let active = true;

        void createMainlineSignature(
            mainline.signaturePayload,
        )
            .then((value) => {
                if (active) {
                    setSignature({
                        gameId,
                        mainline,
                        value,
                    });
                }
            })
            .catch((err) => {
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

    // ----------------------------------------------
    // FIND THIS GAME'S GLOBAL JOB
    // ----------------------------------------------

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

    // ----------------------------------------------
    // MAP MANAGER PROGRESS
    // ----------------------------------------------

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

    // ----------------------------------------------
    // START ANALYSIS
    // ----------------------------------------------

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

    // ----------------------------------------------
    // CANCEL ANALYSIS
    // ----------------------------------------------

    const cancelAnalysis = useCallback(() => {
        if (!job) return;

        if (
            job.status === "queued" ||
            job.status === "running"
        ) {
            cancelReview(job.id);
        }
    }, [job, cancelReview]);

    // ----------------------------------------------
    // RETURN
    // ----------------------------------------------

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
