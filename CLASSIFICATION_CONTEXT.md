# Classification Context - Verbatim Source Capture

Source excerpts below are copied from the current working tree. Full-file sections are complete; excerpts are marked with original 1-based line ranges. No application source was modified. Generated assets, binary files, opening database contents, secrets, and unrelated markup are omitted.

Repository source search (`src/`, excluding generated output and dependencies) covered `classifyMoveDetailed`, `classifyMove`, and `useMoveClassification`. The review pipeline passes `brilliantVerification: null`; `ChessWorkspace.tsx` does not import or call `useBrilliantVerification`. The verifier exists as a standalone hook/service and is imported by the classifier only as a type.

## src/app/hooks/review/useGameReviewAnalysis.ts

````ts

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
    createTacticalPlayAccumulator,
    addTacticalPlaySample,
    finalizeTacticalPlay,
        TACTICAL_OPPONENT_ERROR_THRESHOLD,
} from "@/backend/lib/game-review/analysis/tacticalPlayAnalysis";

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
        );

        const blackAnalysis = createGameAnalysisBreakdown(
            blackPieceActivity,
            blackTacticalPlay,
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
````

## src/app/hooks/chess/useChessEngine.ts

````ts
"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";

import Engine from "../../stockfish/engine";

import {
  EngineAnalysisState,
  EngineLine,
  UseChessEngineProps,
} from "@/types/engine";

export default function useChessEngine({
  fen,
  turn,
}: UseChessEngineProps) {
  const engine = useMemo(() => new Engine(), []);

  const [analysis, setAnalysis] =
    useState<EngineAnalysisState | null>(null);

  const [completedFen, setCompletedFen] = useState<string | null>(null);

  const topMovesDepth = useRef(0);
  const fallbackRef = useRef<EngineAnalysisState | null>(null);

  useEffect(() => {
    const handlePageHide = () => engine.terminate();

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [engine]);

  useEffect(() => {
    topMovesDepth.current = 0;
    fallbackRef.current = null;

    const unsubscribe = engine.onMessage(
      ({
        positionEvaluation,
        possibleMate,
        pv,
        depth,
        multipv,
        bestMove,
      }) => {
        // The current search has finished.
        if (bestMove) {
          setCompletedFen(fen);

          setAnalysis((previous) => {
            if (previous?.fen === fen) {
              return previous;
            }

            if (fallbackRef.current?.fen === fen) {
              return fallbackRef.current;
            }

            // Terminal position (e.g. immediate checkmate / stalemate) where Stockfish emits bestmove (none) without PV lines.
            try {
              const chess = new Chess(fen);
              if (chess.isGameOver()) {
                return {
                  fen,
                  positionEvaluation: chess.isCheckmate()
                    ? turn === "w"
                      ? -100
                      : 100
                    : 0,
                  depth: 1,
                  bestLine: "",
                  possibleMate: "",
                  topMoves: [],
                };
              }
            } catch {
              // Ignore invalid FENs.
            }

            return previous;
          });
          return;
        }

        if (!depth || depth < 1 || !pv || !multipv) return;

        const multiplier = turn === "w" ? 1 : -1;

        const mate =
          possibleMate !== undefined
            ? multiplier * Number(possibleMate)
            : null;

        // Provide a strong signed evaluation fallback when Stockfish reports a mate score without cp.
        const rawEvaluation =
          positionEvaluation !== undefined
            ? multiplier * (Number(positionEvaluation) / 100)
            : mate !== null
              ? mate > 0
                ? 100
                : -100
              : 0;

        const candidate: EngineLine = {
          multipv,
          move: pv.split(/\s+/)[0],
          pv,
          evaluation: rawEvaluation,
          mate,
        };

        if (depth < topMovesDepth.current) return;

        const isNewDepth = depth > topMovesDepth.current;

        if (isNewDepth) {
          topMovesDepth.current = depth;
        }

        const buildNextState = (
          current: EngineAnalysisState | null,
        ): EngineAnalysisState => {
          const base = current?.fen === fen ? current : null;
          const lines = isNewDepth ? [] : base?.topMoves ?? [];

          const topMoves = [
            ...lines.filter((line) => line.multipv !== multipv),
            candidate,
          ].sort((a, b) => a.multipv - b.multipv);

          return {
            fen,
            positionEvaluation:
              multipv === 1
                ? rawEvaluation
                : base?.positionEvaluation ?? 0,
            depth,
            bestLine:
              multipv === 1 ? pv : base?.bestLine ?? "",
            possibleMate:
              multipv === 1
                ? mate !== null
                  ? String(mate)
                  : ""
                : base?.possibleMate ?? "",
            topMoves,
          };
        };

        // Always keep the shallow depth buffered in case search finishes early on a forced mate.
        fallbackRef.current = buildNextState(fallbackRef.current);

        // Publish immediately at depth >= 10, or earlier as soon as a forced mate is detected.
        const hasMate =
          possibleMate !== undefined ||
          fallbackRef.current.topMoves.some((line) => line.mate !== null);

        if (depth >= 10 || hasMate) {
          setAnalysis((previous) => buildNextState(previous));
        }
      },
    );

    engine.evaluatePosition(fen, 24);

    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [fen, turn, engine]);

  const currentAnalysis =
    analysis?.fen === fen ? analysis : null;

  const isAnalyzing = completedFen !== fen;

  return {
    positionEvaluation:
      currentAnalysis?.positionEvaluation ?? 0,

    depth: currentAnalysis?.depth ?? 0,

    bestLine:
      currentAnalysis?.bestLine ?? "",

    possibleMate:
      currentAnalysis?.possibleMate ?? "",

    topMoves:
      currentAnalysis?.topMoves ?? [],

    isAnalyzing,
    isComplete: !isAnalyzing && currentAnalysis !== null,
  };
}
````

## src/app/hooks/chess/useBrilliantVerification.ts

````ts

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
````

## src/app/stockfish/engine.ts

````ts

/*!
 * Stockfish.js (http://github.com/nmrugg/stockfish.js)
 * License: GPL
 */

export type EngineMessage = {
  uciMessage: string;
  bestMove?: string;
  ponder?: string;
  positionEvaluation?: string;
  possibleMate?: string;
  pv?: string;
  depth?: number;
  multipv?: number;
};

export default class Engine {
  stockfish?: Worker;
  onMessage: (callback: (messageData: EngineMessage) => void) => () => void;
  isReady: boolean;

  private listeners = new Set<
    (messageData: EngineMessage) => void
  >();

  private pendingPosition?: {
    fen: string;
    depth: number;
    multipv: number;
  };

  private activeSearch = false;
  private stopRequested = false;

  // Resolves the currently active analyzePosition() promise on cancellation.
  private activeAnalysis?: {
    cancel: () => void;
  };

  constructor() {
    this.isReady = false;

    this.onMessage = (callback) => {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    };

    if (typeof Worker !== "undefined") {
      this.stockfish = new Worker(
        "/stockfish-19-lite-single.js",
      );

      this.stockfish.addEventListener("message", (e) => {
        const message = this.transformSFMessageData(e);

        const shouldSuppress =
          this.stopRequested &&
          (
            message.uciMessage.startsWith("info ") ||
            Boolean(message.bestMove)
          );

        if (!shouldSuppress) {
          this.listeners.forEach((callback) => callback(message));
        }

        if (message.bestMove) {
          this.activeSearch = false;

          if (this.stopRequested) {
            this.stopRequested = false;

            const pendingPosition = this.pendingPosition;
            this.pendingPosition = undefined;

            if (pendingPosition) {
              this.sendPosition(
                pendingPosition.fen,
                pendingPosition.depth,
                pendingPosition.multipv,
              );
            }
          }
        }
      });

      this.init();
    }
  }

  private transformSFMessageData(
    e: MessageEvent<string>,
  ): EngineMessage {
    const uciMessage = e?.data ?? String(e);

    return {
      uciMessage,
      bestMove: uciMessage.match(/bestmove\s+(\S+)/)?.[1],
      ponder: uciMessage.match(/ponder\s+(\S+)/)?.[1],
      positionEvaluation: uciMessage.match(/cp\s+(\S+)/)?.[1],
      possibleMate: uciMessage.match(/mate\s+(\S+)/)?.[1],
      pv: uciMessage.match(/ pv\s+(.*)/)?.[1],
      depth: Number(
        uciMessage.match(/ depth\s+(\S+)/)?.[1] ?? 0,
      ),
      multipv: Number(
        uciMessage.match(/ multipv\s+(\S+)/)?.[1] ?? 0,
      ),
    };
  }

  init() {
    this.stockfish?.postMessage("uci");
    this.stockfish?.postMessage("isready");

    this.onMessage(({ uciMessage }) => {
      if (uciMessage === "readyok") {
        this.isReady = true;

        if (this.pendingPosition) {
          const { fen, depth, multipv } = this.pendingPosition;
          this.pendingPosition = undefined;

          this.sendPosition(fen, depth, multipv);
        }
      }
    });
  }

  onReady(callback: () => void) {
    this.onMessage(({ uciMessage }) => {
      if (uciMessage === "readyok") {
        callback();
      }
    });
  }

  evaluatePosition(
    fen: string,
    depth = 24,
    multipv = 5,
  ) {
    depth = Math.min(24, Math.max(1, depth));
    multipv = Math.min(10, Math.max(1, multipv));

    if (!this.isReady) {
      this.pendingPosition = { fen, depth, multipv };
      this.stockfish?.postMessage("isready");
      return;
    }

    if (this.activeSearch) {
      this.pendingPosition = { fen, depth, multipv };

      if (!this.stopRequested) {
        this.stopRequested = true;
        this.stockfish?.postMessage("stop");
      }

      return;
    }

    this.sendPosition(fen, depth, multipv);
  }

  private sendPosition(
    fen: string,
    depth: number,
    multipv = 5,
  ) {
    this.activeSearch = true;

    this.stockfish?.postMessage(
      `setoption name MultiPV value ${multipv}`,
    );

    this.stockfish?.postMessage(`position fen ${fen}`);
    this.stockfish?.postMessage(`go depth ${depth}`);
  }

  analyzePosition(
    fen: string,
    depth = 18,
    multipv = 5,
  ): Promise<EngineMessage[]> {
    // Do not allow two analyzePosition requests to share one search.
    if (this.activeAnalysis) {
      return Promise.reject(
        new Error("Stockfish is already analyzing a position."),
      );
    }

    return new Promise((resolve) => {
      const lines = new Map<number, EngineMessage>();
      let settled = false;

      let unsubscribe = () => {};

      const finish = (result: EngineMessage[]) => {
        if (settled) return;

        settled = true;
        unsubscribe();

        if (this.activeAnalysis?.cancel === cancel) {
          this.activeAnalysis = undefined;
        }

        resolve(result);
      };

      const cancel = () => {
        // An empty result tells the caller that this search was cancelled.
        finish([]);
      };

      unsubscribe = this.onMessage((message) => {
        if (
          message.depth &&
          message.pv &&
          message.multipv
        ) {
          lines.set(message.multipv, message);
        }

        if (message.bestMove) {
          finish(
            [...lines.values()].sort(
              (a, b) =>
                (a.multipv ?? 0) - (b.multipv ?? 0),
            ),
          );
        }
      });

      this.activeAnalysis = { cancel };

      this.evaluatePosition(fen, depth, multipv);
    });
  }

  stop() {
    this.pendingPosition = undefined;

    // Resolve the pending promise immediately.
    this.activeAnalysis?.cancel();

    if (this.activeSearch && !this.stopRequested) {
      this.stopRequested = true;
      this.stockfish?.postMessage("stop");
    }
  }

  terminate() {
    // Ensure no analyzePosition() promise remains pending.
    this.activeAnalysis?.cancel();

    this.isReady = false;
    this.activeSearch = false;
    this.stopRequested = false;
    this.pendingPosition = undefined;

    this.listeners.clear();

    this.stockfish?.postMessage("quit");
    this.stockfish?.terminate();
    this.stockfish = undefined;
  }
}
````

## src/backend/lib/game-review/engine/accuracy.ts

````ts

import type {
    GamePhase,
} from "@/types/game-review";

import type {
    MoveAccuracyRecord,
    PhaseAccuracyInput,
    WeightedAccuracyRecord,
} from "../types";

// --------------------------------------------------
// WIN PERCENTAGE
// --------------------------------------------------

export function winPercent(
    scoreCp: number,
    mate: number | null = null,
): number {
    if (mate !== null) {
        return mate > 0 ? 100 : 0;
    }

    const cp = Math.max(
        -1000,
        Math.min(1000, scoreCp),
    );

    return 100 / (1 + Math.exp(-0.00368208 * cp));
}

// --------------------------------------------------
// MOVE ACCURACY
// --------------------------------------------------

export function calculateMoveAccuracy(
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
        3.166924740191411;

    return Number(
        Math.max(0, Math.min(100, accuracy)).toFixed(2),
    );
}

// --------------------------------------------------
// STANDARD DEVIATION
// --------------------------------------------------

export function standardDeviation(
    values: number[],
): number {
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

// --------------------------------------------------
// VOLATILITY WEIGHTS
// --------------------------------------------------

export function getVolatilityWeights(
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

// --------------------------------------------------
// WEIGHTED ACCURACY
// --------------------------------------------------

export function calculateWeightedAccuracy(
    records: WeightedAccuracyRecord[],
): number {
    if (!records.length) return 100;

    const totalWeight = records.reduce(
        (sum, record) => sum + record.weight,
        0,
    );

    if (totalWeight <= 0) return 100;

    const weightedMean =
        records.reduce(
            (sum, record) =>
                sum + record.accuracy * record.weight,
            0,
        ) / totalWeight;

    const harmonicMean =
        records.length /
        records.reduce(
            (sum, record) =>
                sum + 1 / Math.max(1, record.accuracy),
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
// GAME ACCURACY
// --------------------------------------------------

export function calculateGameAccuracy(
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

    return calculateWeightedAccuracy(playerMoves);
}

// --------------------------------------------------
// PHASE ACCURACY
// --------------------------------------------------

export function calculatePhaseAccuracy(
    records: MoveAccuracyRecord[],
    positionWinPercents: number[],
    color: "w" | "b",
): PhaseAccuracyInput {
    const phases: GamePhase[] = [
        "opening",
        "middlegame",
        "endgame",
    ];

    const weights = getVolatilityWeights(
        positionWinPercents,
        records.length,
    );

    const result = {} as PhaseAccuracyInput;

    for (const phase of phases) {
        const playerMoves: WeightedAccuracyRecord[] =
            records
                .map((record, index) => ({
                    accuracy: record.accuracy,
                    weight: weights[index] ?? 0.5,
                    color: record.color,
                    phase: record.phase,
                }))
                .filter(
                    (record) =>
                        record.color === color &&
                        record.phase === phase,
                );

        result[phase] = {
            accuracy: playerMoves.length
                ? calculateWeightedAccuracy(playerMoves)
                : 0,
        };
    }

    return result;
}
````

## src/backend/lib/game-review/config.ts

````ts

export const ENGINE_VERSION = "stockfish-19-lite";

export const ANALYSIS_VERSION = 1;

export const REVIEW_DEPTH = 20;

export const REVIEW_MULTIPV = 2;

export const MAX_CRITICAL_MOMENTS = 8;

export const PAWN_SNAPSHOT_INTERVAL = 8;
````

## src/app/hooks/chess/useMoveClassification.ts

````ts
import { useMemo } from "react";
import { Chess } from "chess.js";

import openingIndex from "@/backend/lib/opening-data/openings.json";
import type { BrilliantVerification } from "@/app/hooks/chess/useBrilliantVerification";

export type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "book"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface CandidateMove {
  uci: string;
  score: number;
  mate: number | null;
  pv: string[];
  pvScores?: number[];
  pvMates?: (number | null)[];
}

export interface ClassificationInput {
  fen: string;
  playedMove: string;
  color: "w" | "b";
  moves: CandidateMove[];
  beforeEvaluation: number;
  afterEvaluation?: number;
  afterMate?: number | null;
  scorePerspective?: "mover" | "white";
  isBookMove?: boolean;
  beforeMate?: number | null;
  brilliantVerification?: BrilliantVerification | null;
  isEngineComplete?: boolean;
}

export interface ClassificationResult {
  classification: Classification;
  reason: string;
}

interface EcoOpeningEntry {
  eco: string;
  name: string;
  pgn: string;
  plyCount: number;
}

const ecoOpenings =
  openingIndex as Record<string, EcoOpeningEntry>;

const T = {
  bestEps: 0.005,
  bestLoss: 0.5,
  good: 2.5,
  inaccuracy: 5,
  mistake: 10,
  blunder: 15,

  floorBandCp: 100,
  floorMistakeCp: 100,

  sourceTolerance: 0.04,

  greatMargin: 0.15,
  greatMinBest: 0.35,

  // Brilliant-specific thresholds.
  brilliantMaxLoss: 2,
  brilliantMinExpectedPoints: 0.45,
};

const WIN_K = 0.00368208;
const CP_CLAMP = 1000;
const MATE_BASE = 100000;
const MATE_THRESHOLD = MATE_BASE / 2;

const SEVERITY: Classification[] = [
  "best",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
];

function normalizeMate(
  mate: number | null | undefined,
): number | null {
  if (
    mate === null ||
    mate === undefined ||
    !Number.isFinite(mate) ||
    mate === 0
  ) {
    return null;
  }

  return mate;
}

function scoreFrom(
  cp: number,
  mate: number | null | undefined,
): number {
  const m = normalizeMate(mate);

  if (m !== null) {
    return m > 0
      ? MATE_BASE - m
      : -MATE_BASE - m;
  }

  return cp;
}

function getScore(move: CandidateMove): number {
  return scoreFrom(move.score, move.mate);
}

function isMateScore(score: number): boolean {
  return Math.abs(score) >= MATE_THRESHOLD;
}

function expectedPoints(score: number): number {
  if (score >= MATE_THRESHOLD) return 1;
  if (score <= -MATE_THRESHOLD) return 0;

  if (!Number.isFinite(score)) return 0.5;

  const clamped = Math.max(
    -CP_CLAMP,
    Math.min(CP_CLAMP, score),
  );

  return 1 / (1 + Math.exp(-WIN_K * clamped));
}

function flipMove(move: CandidateMove): CandidateMove {
  const mate = normalizeMate(move.mate);

  return {
    ...move,
    score: -move.score,
    mate: mate === null ? null : -mate,
  };
}

type Sq = Parameters<Chess["get"]>[0];

function normalizeUci(fen: string, uci: string): string {
  const u = uci.trim().toLowerCase();

  if (u.length < 4) return u;

  try {
    const game = new Chess(fen);

    const from = u.slice(0, 2);
    const to = u.slice(2, 4);

    const piece = game.get(from as Sq);
    const target = game.get(to as Sq);

    if (
      piece &&
      piece.type === "k" &&
      target &&
      target.type === "r" &&
      target.color === piece.color
    ) {
      return from + (to[0] === "h" ? "g" : "c") + from[1];
    }
  } catch {
    // Keep original notation if the FEN is invalid.
  }

  return u;
}

/**
 * Converts FEN to the same EPD key used by openings.json.
 */
function getPositionKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(" ");
}

/**
 * Checks whether the position AFTER the played move
 * exists in the local ECO database.
 */
function isEcoBookMove(
  fen: string,
  playedMove: string,
): boolean {
  if (!fen || !playedMove) return false;

  try {
    const game = new Chess(fen);

    const uci = normalizeUci(fen, playedMove);

    if (uci.length < 4) return false;

    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);

    const promotion =
      uci.length >= 5
        ? (uci[4] as "q" | "r" | "b" | "n")
        : undefined;

    const move = game.move({
      from,
      to,
      ...(promotion ? { promotion } : {}),
    });

    if (!move) return false;

    const resultingPositionKey = getPositionKey(game.fen());

    return Boolean(ecoOpenings[resultingPositionKey]);
  } catch {
    return false;
  }
}

function atLeast(
  current: Classification,
  floor: Classification,
): Classification {
  const ci = SEVERITY.indexOf(current);
  const fi = SEVERITY.indexOf(floor);

  if (ci === -1 || fi === -1) return current;

  return fi > ci ? floor : current;
}

function isGreatMove(
  sorted: CandidateMove[],
  playedUci: string,
): boolean {
  if (sorted.length < 2) return false;

  if (
    sorted[0].uci !== playedUci &&
    getScore(sorted[0]) > getScore(sorted[1])
  ) {
    return false;
  }

  const bestEP = expectedPoints(getScore(sorted[0]));
  const secondEP = expectedPoints(getScore(sorted[1]));

  if (bestEP < T.greatMinBest) return false;

  return bestEP - secondEP >= T.greatMargin;
}

function classifyByLoss(loss: number): Classification {
  if (loss <= T.bestLoss) return "best";
  if (loss <= T.good) return "good";
  if (loss < T.inaccuracy) return "good";
  if (loss < T.mistake) return "inaccuracy";
  if (loss < T.blunder) return "mistake";

  return "blunder";
}

function detectPerspective(
  moves: CandidateMove[],
  beforeEvaluation: number,
  afterEvaluation: number | undefined,
  color: "w" | "b",
  beforeMate?: number | null,
  afterMate?: number | null,
): "mover" | "white" {
  if (color === "w") return "mover";

  const hasBeforeMate = beforeMate !== null && beforeMate !== undefined && beforeMate !== 0;
  const hasAfterMate = afterMate !== null && afterMate !== undefined && afterMate !== 0;

  if (
    !moves.length ||
    (!Number.isFinite(beforeEvaluation) && !hasBeforeMate)
  ) {
    return "mover";
  }

  const moverSorted = [...moves].sort(
    (a, b) => getScore(b) - getScore(a),
  );

  const whiteSorted = [...moves.map(flipMove)].sort(
    (a, b) => getScore(b) - getScore(a),
  );

  const moverBest = getScore(moverSorted[0]);
  const whiteBest = getScore(whiteSorted[0]);

  const beforeRef = scoreFrom(
    Number.isFinite(beforeEvaluation) ? beforeEvaluation : 0,
    beforeMate,
  );

  const moverGap = Math.abs(beforeRef - moverBest);
  const whiteGap = Math.abs(-beforeRef - whiteBest);

  if (whiteGap < moverGap) return "white";
  if (moverGap < whiteGap) return "mover";

  if (
    (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)) ||
    hasAfterMate
  ) {
    const afterRef = scoreFrom(
      afterEvaluation !== undefined && Number.isFinite(afterEvaluation)
        ? afterEvaluation
        : 0,
      afterMate,
    );
    const moverAfterGap = Math.abs(afterRef - moverBest);
    const whiteAfterGap = Math.abs(-afterRef - whiteBest);

    if (whiteAfterGap < moverAfterGap) return "white";
    if (moverAfterGap < whiteAfterGap) return "mover";
  }

  return "mover";
}

/**
 * A Brilliant move must:
 * - Have a successful sacrifice verification.
 * - Match the position being classified.
 * - Have a trusted candidate evaluation.
 * - Have very little winning-chance loss.
 * - Retain a reasonable expected-points score.
 *
 * The verification hook is responsible for checking the
 * sacrifice and its compensation.
 */
function isBrilliantMove(
  verification: BrilliantVerification | null | undefined,
  fen: string,
  candidateTrusted: boolean,
  candidateExists: boolean,
  loss: number,
  playedEP: number,
): boolean {
  if (!verification?.verified) return false;

  if (verification.fen !== fen) return false;

  if (!candidateTrusted || !candidateExists) return false;

  if (loss > T.brilliantMaxLoss) return false;

  if (playedEP < T.brilliantMinExpectedPoints) return false;

  return true;
}

export function classifyMoveDetailed(
  input: ClassificationInput,
): ClassificationResult | null {
  const {
    fen,
    color,
    beforeEvaluation,
    afterEvaluation,
    afterMate = null,
    beforeMate = null,
    brilliantVerification = null,
  } = input;

  if (!input.playedMove) return null;

  // Book always takes priority over engine classification.
  if (input.isBookMove || isEcoBookMove(fen, input.playedMove)) {
    return {
      classification: "book",
      reason: "position found in local ECO database",
    };
  }

  if (input.isEngineComplete === false) return null;

  const playedMove = normalizeUci(fen, input.playedMove);

  // Check if the played move delivers immediate checkmate on the board.
  let deliversCheckmate = false;
  try {
    const checkGame = new Chess(fen);
    const from = playedMove.slice(0, 2);
    const to = playedMove.slice(2, 4);
    const promo =
      playedMove.length >= 5
        ? (playedMove[4] as "q" | "r" | "b" | "n")
        : undefined;
    if (checkGame.move({ from, to, ...(promo ? { promotion: promo } : {}) })) {
      deliversCheckmate = checkGame.isCheckmate();
    }
  } catch {
    // Ignore invalid FEN/move notation.
  }

  if (deliversCheckmate) {
    if (
      isBrilliantMove(
        brilliantVerification,
        fen,
        true,
        true,
        0,
        1,
      )
    ) {
      return {
        classification: "brilliant",
        reason: "brilliant checkmate sacrifice",
      };
    }

    return {
      classification: "best",
      reason: "delivers checkmate",
    };
  }

  if (!input.moves.length) return null;

  const scorePerspective: "mover" | "white" =
    input.scorePerspective ??
    detectPerspective(
      input.moves,
      beforeEvaluation,
      afterEvaluation,
      color,
      beforeMate,
      afterMate,
    );

  const flip =
    scorePerspective === "white" && color === "b";

  const sign = flip ? -1 : 1;

  const seen = new Set<string>();
  const moves: CandidateMove[] = [];

  for (const raw of input.moves) {
    const move: CandidateMove = {
      ...raw,
      uci: normalizeUci(fen, raw.uci),
    };

    if (seen.has(move.uci)) continue;

    seen.add(move.uci);
    moves.push(flip ? flipMove(move) : move);
  }

  try {
    if (new Chess(fen).moves().length === 1) {
      return {
        classification: "best",
        reason: "only legal move",
      };
    }
  } catch {
    // Continue with engine data.
  }

  const sorted = [...moves].sort(
    (a, b) => getScore(b) - getScore(a),
  );

  const best = sorted[0];
  const bestScore = getScore(best);
  const bestEP = expectedPoints(bestScore);

  const candidate =
    moves.find((move) => move.uci === playedMove) ?? null;

  const candScore = candidate ? getScore(candidate) : null;

  const isTop =
    candScore !== null &&
    expectedPoints(candScore) >= bestEP - T.bestEps;

  const hasAfter =
    (
      afterEvaluation !== undefined &&
      Number.isFinite(afterEvaluation)
    ) ||
    (afterMate !== null && afterMate !== 0);

  const afterScore = hasAfter
    ? scoreFrom(
        sign *
          (
            afterEvaluation !== undefined &&
            Number.isFinite(afterEvaluation)
              ? afterEvaluation
              : 0
          ),
        afterMate === null ? null : sign * afterMate,
      )
    : null;

  let playedScore: number;
  let candidateTrusted = candidate !== null;
  let scoreNote = "";

  if (isTop && candScore !== null) {
    playedScore = candScore;
  } else if (afterScore !== null && candScore !== null) {
    const candIsWinningMate = isMateScore(candScore) && candScore > 0;
    const afterHasMate = isMateScore(afterScore);

    // If MultiPV before the move already proved forced mate and the after-position hasn't resolved mate yet, trust MultiPV.
    if (candIsWinningMate && !afterHasMate && afterScore >= 0) {
      playedScore = candScore;
    } else {
      const gap = Math.abs(
        expectedPoints(afterScore) -
        expectedPoints(candScore),
      );

      if (gap <= T.sourceTolerance) {
        playedScore = candScore;
      } else {
        playedScore = afterScore;
        candidateTrusted = false;
        scoreNote = " (bar and MultiPV disagree, bar used)";
      }
    }
  } else if (afterScore !== null) {
    playedScore = afterScore;
  } else if (candScore !== null) {
    playedScore = candScore;
  } else {
    playedScore = getScore(sorted[sorted.length - 1]);
    scoreNote =
      " (played move not in MultiPV, eval is an upper bound)";
  }

  const playedEP = expectedPoints(playedScore);

  const beforeScore =
    Number.isFinite(beforeEvaluation) ||
    (beforeMate !== null && beforeMate !== 0)
      ? scoreFrom(
          sign * (Number.isFinite(beforeEvaluation) ? beforeEvaluation : 0),
          beforeMate === null ? null : sign * beforeMate,
        )
      : null;

  const beforeEP =
    beforeScore === null
      ? bestEP
      : expectedPoints(beforeScore);

  const useBefore =
    beforeScore !== null &&
    beforeEP - bestEP > T.sourceTolerance;

  const refScore = useBefore
    ? beforeScore!
    : bestScore;

  const refEP = useBefore ? beforeEP : bestEP;

  const loss = isTop
    ? 0
    : Math.max(0, (refEP - playedEP) * 100);

  // Brilliant takes priority over Great and Best.
  if (
    isBrilliantMove(
      brilliantVerification,
      fen,
      candidateTrusted,
      candidate !== null,
      loss,
      playedEP,
    )
  ) {
    return {
      classification: "brilliant",
      reason: "verified sound sacrifice with sufficient compensation",
    };
  }

  if (candidate && candidateTrusted) {
    if (isTop && isGreatMove(sorted, candidate.uci)) {
      return {
        classification: "great",
        reason: "top move, every alternative is clearly worse",
      };
    }
  }

  if (isTop) {
    return {
      classification: "best",
      reason: "engine top move",
    };
  }

  // Any move that still forces checkmate for the mover is winning and must never be marked bad.
  if (isMateScore(playedScore) && playedScore > 0) {
    return {
      classification: "good",
      reason: "maintains forced checkmate",
    };
  }

  let classification = classifyByLoss(loss);

  let reason =
    `Winning-chance loss: ${loss.toFixed(2)} percentage points${scoreNote}`;

  const raise = (
    floor: Classification,
    why: string,
  ) => {
    const next = atLeast(classification, floor);

    if (next !== classification) {
      classification = next;
      reason = `${why}${scoreNote}`;
    }
  };

  const playedMated =
    isMateScore(playedScore) && playedScore < 0;

  const refMated =
    isMateScore(refScore) && refScore < 0;

  if (playedMated && !refMated) {
    raise("blunder", "allows a forced mate");
  } else if (
    !isMateScore(playedScore) &&
    !isMateScore(refScore) &&
    Math.abs(refScore) <= T.floorBandCp
  ) {
    const cpLoss = refScore - playedScore;

    if (cpLoss >= T.floorMistakeCp) {
      raise(
        "mistake",
        `lost ${(cpLoss / 100).toFixed(2)} pawns from a balanced position`,
      );
    }
  }

  return {
    classification,
    reason,
  };
}

export function classifyMove(
  input: ClassificationInput,
): Classification | null {
  return (
    classifyMoveDetailed(input)?.classification ?? null
  );
}

export function useMoveClassification({
  fen,
  playedMove,
  color,
  moves,
  beforeEvaluation,
  beforeMate,
  afterEvaluation,
  afterMate,
  scorePerspective,
  brilliantVerification,
  isEngineComplete,
}: ClassificationInput): Classification | null {
  const isBookMove = useMemo(
    () => isEcoBookMove(fen, playedMove),
    [fen, playedMove],
  );

  return useMemo(() => {
    // Book takes priority over Brilliant, Great and Best.
    if (isBookMove) {
      return "book";
    }

    return (
      classifyMoveDetailed({
        fen,
        playedMove,
        color,
        moves,
        beforeEvaluation,
        beforeMate,
        afterEvaluation,
        afterMate,
        scorePerspective,
        brilliantVerification,
        isEngineComplete,
        isBookMove: false,
      })?.classification ?? null
    );
  }, [
    isBookMove,
    fen,
    playedMove,
    color,
    moves,
    beforeEvaluation,
    beforeMate,
    afterEvaluation,
    afterMate,
    scorePerspective,
    brilliantVerification,
    isEngineComplete,
  ]);
}
````

## src/app/hooks/openings/useOpeningMistakeAnalysis.ts

````ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";

import Engine from "@/app/stockfish/engine";
import {
  classifyMove,
  type Classification,
} from "@/app/hooks/chess/useMoveClassification";
import type { ExplorerMove } from "@/types/opening-explorer";

export interface AnalyzedPopularMove {
  uci: string;
  san: string;
  games: number;
  popularityPct: number;
  whitePct: number;
  drawPct: number;
  blackPct: number;
  averageRating: number;
  openingName: string | null;
  evalAfter: number; // White perspective, in pawns
  mateAfter: number | null;
  evalLoss: number; // Mover's loss vs best move, in pawns
  classification: Classification;
  punishmentSan: string[];
  punishmentUci: string[];
  afterFen: string;
}

interface SingleEvalResult {
  evalCpWhite: number;
  mateWhite: number | null;
  bestMoveUci: string;
  pv: string;
  topMoves: {
    uci: string;
    score: number;
    mate: number | null;
    pv: string[];
  }[];
}

function uciLineToSan(fen: string, uciMoves: string[]): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];

  for (const uci of uciMoves) {
    if (!uci || uci.length < 4) break;
    try {
      const mv = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4].toLowerCase() } : {}),
      });
      if (!mv) break;
      sans.push(mv.san);
    } catch {
      break;
    }
  }

  return sans;
}

function evaluateFenOnce(
  engine: Engine,
  fen: string,
  targetDepth: number,
  signal: AbortSignal,
): Promise<SingleEvalResult> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Aborted"));
      return;
    }

    const turn = fen.split(" ")[1] === "b" ? "b" : "w";
    const multiplier = turn === "w" ? 1 : -1;

    let latestDepth = 0;
    const lineMap = new Map<
      number,
      { uci: string; score: number; mate: number | null; pv: string[] }
    >();
    let bestEvalCpWhite = 0;
    let bestMateWhite: number | null = null;
    let bestPv = "";
    let bestMoveUci = "";

    const cleanup = () => {
      unsubscribe();
      signal.removeEventListener("abort", onAbort);
    };

    const onAbort = () => {
      engine.stop();
      cleanup();
      reject(new Error("Aborted"));
    };

    signal.addEventListener("abort", onAbort);

    const unsubscribe = engine.onMessage((msg) => {
      if (signal.aborted) return;

      if (msg.depth && msg.pv && msg.multipv) {
        if (msg.depth > latestDepth) {
          latestDepth = msg.depth;
          lineMap.clear();
        }

        if (msg.depth === latestDepth) {
          const scoreCpWhite =
            msg.positionEvaluation !== undefined
              ? multiplier * Number(msg.positionEvaluation)
              : 0;
          const mateWhite =
            msg.possibleMate !== undefined
              ? multiplier * Number(msg.possibleMate)
              : null;
          const pvMoves = msg.pv.trim().split(/\s+/);

          lineMap.set(msg.multipv, {
            uci: pvMoves[0] ?? "",
            score: scoreCpWhite,
            mate: mateWhite,
            pv: pvMoves,
          });

          if (msg.multipv === 1) {
            bestEvalCpWhite = scoreCpWhite;
            bestMateWhite = mateWhite;
            bestPv = msg.pv;
            bestMoveUci = pvMoves[0] ?? "";
          }
        }
      }

      if (msg.bestMove) {
        cleanup();
        const topMoves = Array.from(lineMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([, val]) => val);

        resolve({
          evalCpWhite: bestEvalCpWhite,
          mateWhite: bestMateWhite,
          bestMoveUci: bestMoveUci || msg.bestMove,
          pv: bestPv,
          topMoves,
        });
      }
    });

    engine.evaluatePosition(fen, targetDepth);
  });
}

export function useOpeningMistakeAnalysis() {
  const engineRef = useRef<Engine | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [scannedFen, setScannedFen] = useState<string | null>(null);
  const [baseBestMoveSan, setBaseBestMoveSan] = useState<string | null>(null);
  const [baseBestMoveUci, setBaseBestMoveUci] = useState<string | null>(null);
  const [baseEval, setBaseEval] = useState<number>(0);
  const [results, setResults] = useState<AnalyzedPopularMove[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cancelScan = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      if (engineRef.current) {
        engineRef.current.terminate();
        engineRef.current = null;
      }
    };
  }, []);

  const runScan = useCallback(
    async (baseFen: string, popularMoves: ExplorerMove[]) => {
      const targetMoves = popularMoves.slice(0, 10);
      if (!targetMoves.length) return;

      cancelScan();

      const controller = new AbortController();
      abortRef.current = controller;

      if (!engineRef.current) {
        engineRef.current = new Engine();
      }
      const engine = engineRef.current;

      setScanning(true);
      setError(null);
      setResults([]);
      setProgress({ done: 0, total: targetMoves.length });

      try {
        const baseResult = await evaluateFenOnce(
          engine,
          baseFen,
          12,
          controller.signal,
        );

        if (controller.signal.aborted) return;

        const baseBestSans = uciLineToSan(baseFen, [baseResult.bestMoveUci]);
        setScannedFen(baseFen);
        setBaseBestMoveUci(baseResult.bestMoveUci);
        setBaseBestMoveSan(baseBestSans[0] ?? baseResult.bestMoveUci);
        setBaseEval(baseResult.evalCpWhite / 100);

        const moverColor: "w" | "b" =
          baseFen.split(" ")[1] === "b" ? "b" : "w";
        const moverSign = moverColor === "w" ? 1 : -1;
        const totalGamesAll = targetMoves.reduce(
          (sum, m) => sum + m.white + m.draws + m.black,
          0,
        );

        const analyzed: AnalyzedPopularMove[] = [];

        for (let i = 0; i < targetMoves.length; i++) {
          if (controller.signal.aborted) return;

          const mv = targetMoves[i];
          const games = mv.white + mv.draws + mv.black;
          const chess = new Chess(baseFen);

          try {
            chess.move({
              from: mv.uci.slice(0, 2),
              to: mv.uci.slice(2, 4),
              ...(mv.uci[4] ? { promotion: mv.uci[4].toLowerCase() } : {}),
            });
          } catch {
            setProgress({ done: i + 1, total: targetMoves.length });
            continue;
          }

          const afterFen = chess.fen();
          const afterRes = await evaluateFenOnce(
            engine,
            afterFen,
            11,
            controller.signal,
          );

          if (controller.signal.aborted) return;

          const rawLossCp =
            moverSign * (baseResult.evalCpWhite - afterRes.evalCpWhite);
          const evalLoss = Math.max(0, rawLossCp / 100);

          const classification =
            classifyMove({
              fen: baseFen,
              playedMove: mv.uci,
              color: moverColor,
              moves: baseResult.topMoves,
              beforeEvaluation: baseResult.evalCpWhite,
              afterEvaluation: afterRes.evalCpWhite,
              afterMate: afterRes.mateWhite,
              scorePerspective: "white",
            }) ?? "good";

          const punishmentUci = afterRes.pv
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 5);
          const punishmentSan = uciLineToSan(afterFen, punishmentUci);

          analyzed.push({
            uci: mv.uci,
            san: mv.san,
            games,
            popularityPct: totalGamesAll ? (games / totalGamesAll) * 100 : 0,
            whitePct: games ? (mv.white / games) * 100 : 0,
            drawPct: games ? (mv.draws / games) * 100 : 0,
            blackPct: games ? (mv.black / games) * 100 : 0,
            averageRating: mv.averageRating,
            openingName: mv.opening?.name ?? null,
            evalAfter: afterRes.evalCpWhite / 100,
            mateAfter: afterRes.mateWhite,
            evalLoss,
            classification,
            punishmentSan,
            punishmentUci,
            afterFen,
          });

          setResults([...analyzed]);
          setProgress({ done: i + 1, total: targetMoves.length });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Stockfish scan was interrupted.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setScanning(false);
        }
      }
    },
    [cancelScan],
  );

  return {
    scanning,
    progress,
    scannedFen,
    baseBestMoveSan,
    baseBestMoveUci,
    baseEval,
    results,
    error,
    runScan,
    cancelScan,
  };
}
````

## src/backend/lib/game-review/engine/engineHelpers.ts

````ts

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
````

## src/backend/lib/game-review/types.ts

````ts

import type {
    ExplainMoveRequest,
} from "@/backend/ai/validation/moveExplanation-validation";

import type {
    CandidateMove,
} from "@/app/hooks/chess/useMoveClassification";

import type {
    GamePhase,
    CriticalMoment,
    MoveClassification,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

export interface EnginePosition {
    candidates: CandidateMove[];
    best: CandidateMove;
}

export interface MoveAccuracyRecord {
    accuracy: number;
    color: "w" | "b";
    phase: GamePhase;
}

export interface WeightedAccuracyRecord {
    accuracy: number;
    weight: number;
}

export interface PhaseAccuracyInput {
    opening: {
        accuracy: number;
    };
    middlegame: {
        accuracy: number;
    };
    endgame: {
        accuracy: number;
    };
}

export interface PendingCriticalMoment {
    moment: CriticalMoment;
    explanationRequest: ExplainMoveRequest;
}

export interface CriticalMomentExplanationInput {
    move: MainlineData["moves"][number];
    classification: MoveClassification;
    afterPosition: EnginePosition;
    previousMoves: string[];
}
````

## src/backend/lib/games/getMainline.ts

````ts

import type { VariationNode } from "@/types/chess/game";

export type GameNodes =
  | Record<string, VariationNode>
  | Map<string, VariationNode>;

export interface MainlineMove {
  nodeId: string;
  ply: number;
  move: NonNullable<VariationNode["move"]>;
  uci: string;
  beforeFen: string;
  afterFen: string;
}

export interface MainlineData {
  startingFen: string;
  moves: MainlineMove[];
  positions: string[];
  signaturePayload: string;
}

function getNode(
  nodes: GameNodes,
  nodeId: string,
): VariationNode | undefined {
  return nodes instanceof Map
    ? nodes.get(nodeId)
    : nodes[nodeId];
}

export function getMainline(nodes: GameNodes): MainlineData {
  const root = getNode(nodes, "root");

  if (!root) {
    throw new Error("Invalid game: root node not found.");
  }

  if (!root.fen) {
    throw new Error("Invalid game: starting FEN not found.");
  }

  const startingFen = root.fen;
  const moves: MainlineMove[] = [];
  const positions: string[] = [startingFen];

  const visited = new Set<string>(["root"]);

  let currentNode = root;
  let ply = 1;

  while (currentNode.mainChildId) {
    const childId = currentNode.mainChildId;

    if (visited.has(childId)) {
      throw new Error(
        `Invalid game: cycle detected at node "${childId}".`,
      );
    }

    const child = getNode(nodes, childId);

    if (!child) {
      throw new Error(
        `Invalid game: mainline child "${childId}" does not exist.`,
      );
    }

    if (child.parentId !== currentNode.id) {
      throw new Error(
        `Invalid game: node "${childId}" has an incorrect parent.`,
      );
    }

    if (!child.move) {
      throw new Error(
        `Invalid game: mainline node "${childId}" has no move.`,
      );
    }

    const move = child.move;

    const uci =
      `${move.from}${move.to}${move.promotion ?? ""}`;

    moves.push({
      nodeId: child.id,
      ply,
      move,
      uci,
      beforeFen: currentNode.fen,
      afterFen: child.fen,
    });

    positions.push(child.fen);
    visited.add(childId);

    currentNode = child;
    ply++;
  }

  const signaturePayload = JSON.stringify({
    startingFen,
    moves: moves.map((move) => move.uci),
  });

  return {
    startingFen,
    moves,
    positions,
    signaturePayload,
  };
}
````

## src/app/components/chess/ChessWorkspace.tsx

### Classification-to-board label mapping (original lines 76-89)

````tsx
const ACCURACY_LABELS: Record<
  Classification,
  | "Brilliant"
  | "Great"
  | "Best"
  | "Book"
  | "Good"
  | "Inaccuracy"
  | "Mistake"
  | "Blunder"
> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
````

### Workspace game state and review wiring (original lines 166-277)

````tsx
function WorkspaceGame({ game }: WorkspaceGameProps) {
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">(
    "white",
  );

  const [activeTab, setActiveTab] = useState<SidebarTab>("analysis");
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showAvatar, setShowAvatar] = useState(false);
  const [isHistoryCollapsed, setIsHistoryCollapsed] = useState(false);

  // --------------------------------------------------
  // CHESS GAME
  // --------------------------------------------------

  const {
    fen,
    turn,
    opening,
    handlePieceDrop,
    nodes,
    currentNodeId,
    currentNode,
    forwardNodeIds,
    goToNode,
    goToFirstMove,
    goToPreviousMove,
    goToNextMove,
    goToLastMove,
    canGoBack,
    canGoForward,
  } = useChessGame(game);

  const searchParams = useSearchParams();
  const requestedNodeId = searchParams.get("nodeId");

  const handledNodeRequestRef = useRef<string | null>(null);

  useEffect(() => {
    if (!requestedNodeId) return;

    // Don't repeatedly navigate to the same node.
    if (handledNodeRequestRef.current === requestedNodeId) return;

    // Wait until the requested node exists in the game tree.
    if (!nodes[requestedNodeId]) return;

    handledNodeRequestRef.current = requestedNodeId;

    goToNode(requestedNodeId);
  }, [requestedNodeId, nodes, goToNode]);

  // Keep the latest selected node available to async callbacks.
  const currentNodeIdRef = useRef(currentNodeId);

  useEffect(() => {
    currentNodeIdRef.current = currentNodeId;
  }, [currentNodeId]);

  // --------------------------------------------------
  // GAME REVIEW
  // --------------------------------------------------

  const gameReview = useGameReview({
    gameId: game._id,
    nodes,
  });

  const reviewAnalysis = useGameReviewAnalysis({
    gameId: game._id,
    nodes,
    enabled: gameReview.needsAnalysis,
  });

  const { refreshReview } = gameReview;

  const reviewGraphMoves = useMemo(() => {
    if (!gameReview.review) return [];

    // Resolve mainline nodeIds by 1-based ply so graph points always navigate cleanly.
    const mainlineNodeIds: string[] = [];
    const visited = new Set<string>(["root"]);
    let cursor = nodes.root;

    while (cursor?.mainChildId && !visited.has(cursor.mainChildId)) {
      visited.add(cursor.mainChildId);
      mainlineNodeIds.push(cursor.mainChildId);
      cursor = nodes[cursor.mainChildId];
    }

    return gameReview.review.moves.map((move) => ({
      ...move,
      nodeId:
        move.nodeId && nodes[move.nodeId]
          ? move.nodeId
          : (mainlineNodeIds[move.ply - 1] ?? ""),
    }));
  }, [gameReview.review, nodes]);

  useEffect(() => {
    if (reviewAnalysis.job?.status !== "completed") {
      return;
    }

    void refreshReview();
  }, [reviewAnalysis.job?.id, reviewAnalysis.job?.status, refreshReview]);

  // --------------------------------------------------
  // SAVE GAME
  // --------------------------------------------------

  const { status, saveNow, retrySave, canRetry } = useGameAutosave({
    gameId: game._id,
````

### Current-position and before-move Stockfish initialization, score conversion, and hook call (original lines 284-375)

````tsx
  });

  // --------------------------------------------------
  // STOCKFISH: CURRENT POSITION
  // --------------------------------------------------

  const {
    positionEvaluation,
    depth,
    bestLine,
    possibleMate,
    topMoves,
    isComplete: isAfterEngineComplete,
  } = useChessEngine({
    fen,
    turn,
  });

  const bestMove = topMoves[0]?.move;

  const engineAnalysis = useMemo(
    () => ({
      fen,
      positionEvaluation,
      possibleMate,
      depth,
      bestLine,
      topMoves,
    }),
    [fen, positionEvaluation, possibleMate, depth, bestLine, topMoves],
  );

  // --------------------------------------------------
  // SELECTED MOVE INFORMATION
  // --------------------------------------------------

  const lastMove = currentNode?.move;
  const previousFen = lastMove?.before;

  const playedMove = lastMove
    ? `${lastMove.from}${lastMove.to}${lastMove.promotion ?? ""}`
    : "";

  const moverColor = lastMove?.color;

  const parentNode = currentNode.parentId ? nodes[currentNode.parentId] : null;

  // --------------------------------------------------
  // STOCKFISH: POSITION BEFORE SELECTED MOVE
  // --------------------------------------------------

  const classificationEngine = useChessEngine({
    fen: previousFen ?? fen,
    turn: moverColor ?? turn,
  });

  const classificationMoves = classificationEngine.topMoves.map((move) => ({
    uci: move.move,
    score: move.evaluation * 100,
    mate: move.mate ?? null,
    pv: move.pv.split(" "),
  }));

  const moveAccuracy = useMoveClassification({
    fen: previousFen ?? fen,
    playedMove,
    color: moverColor ?? turn,
    moves: classificationMoves,
    beforeEvaluation: classificationEngine.positionEvaluation * 100,
    beforeMate: classificationEngine.possibleMate
      ? Number(classificationEngine.possibleMate)
      : null,
    afterEvaluation: positionEvaluation * 100,
    afterMate: possibleMate ? Number(possibleMate) : null,
    scorePerspective: "white",
  });

  const isAfterEngineReady =
    depth >= 10 || isAfterEngineComplete || Boolean(possibleMate);

  const isBeforeEngineReady =
    classificationEngine.depth >= 10 ||
    classificationEngine.isComplete ||
    Boolean(classificationEngine.possibleMate);

  const chessMoveAccuracy = moveAccuracy
    ? ACCURACY_LABELS[moveAccuracy]
    : undefined;

  // --------------------------------------------------
  // SHARED AI EXPLANATION CACHE
  // --------------------------------------------------
````

### Classification gating and AI Coach handoff (original lines 410-560)

````tsx

  const explanationError =
    explanationState?.nodeId === currentNodeId ? explanationState.error : null;

  const explaining = explainingNodeId === currentNodeId;

  // --------------------------------------------------
  // AVATAR COMMENTARY
  // --------------------------------------------------

  // Avatar receives its commentary from the same AI Coach response.
  const avatarCommentary = explanation?.avatar ?? null;

  const avatarLoading = explaining;

  // --------------------------------------------------
  // REQUEST AI COACH + AVATAR
  // --------------------------------------------------

  const loadMoveExplanation = useCallback(
    async (forceRegenerate = false) => {
      if (!parentNode || !currentNode.move || !moveAccuracy) {
        return;
      }

      const requestedNodeId = currentNodeId;

      // Don't generate another request while one is running.
      if (explanationRequests.current.has(requestedNodeId)) {
        return;
      }

      // Reuse cached result unless regeneration was requested.
      if (!forceRegenerate) {
        const cachedExplanation = explanationCache.current.get(requestedNodeId);

        if (cachedExplanation) {
          setExplanationState({
            nodeId: requestedNodeId,
            explanation: cachedExplanation,
            error: null,
          });

          return;
        }
      }

      if (forceRegenerate) {
        explanationCache.current.delete(requestedNodeId);
      }

      explanationRequests.current.add(requestedNodeId);

      setExplainingNodeId(requestedNodeId);

      setExplanationState({
        nodeId: requestedNodeId,
        explanation: null,
        error: null,
      });

      try {
        const result = await requestMoveExplanation({
          node: currentNode,
          parentNode,
          analysis: engineAnalysis,
          classification: moveAccuracy,
        });

        // Cache the result even if the user has navigated away.
        // This way, returning to this move can reuse the result.
        explanationCache.current.set(requestedNodeId, result);

        // Only update the visible state if this is still
        // the currently selected move.
        if (currentNodeIdRef.current === requestedNodeId) {
          setExplanationState({
            nodeId: requestedNodeId,
            explanation: result,
            error: null,
          });
        }
      } catch (error) {
        if (currentNodeIdRef.current === requestedNodeId) {
          setExplanationState({
            nodeId: requestedNodeId,
            explanation: null,
            error:
              error instanceof Error
                ? error.message
                : "Unable to generate the explanation.",
          });
        }
      } finally {
        explanationRequests.current.delete(requestedNodeId);

        setExplainingNodeId((previous) =>
          previous === requestedNodeId ? null : previous,
        );
      }
    },
    [currentNodeId, currentNode, parentNode, engineAnalysis, moveAccuracy],
  );

  // Manual button handler.
  const handleExplainMove = useCallback(() => {
    void loadMoveExplanation();
  }, [loadMoveExplanation]);

  // Regeneration handler.
  const handleRegenerateExplanation = useCallback(() => {
    void loadMoveExplanation(true);
  }, [loadMoveExplanation]);

  // --------------------------------------------------
  // AUTOMATIC SHARED AI EXPLANATION
  // --------------------------------------------------

  useEffect(() => {
    if (!showAnalysis && !showAvatar) return;

    if (!currentNode.move || !parentNode) return;

    if (!previousFen || !moveAccuracy) return;

    // Wait for Stockfish analysis (or forced-mate / terminal completion) of both positions.
    if (!isAfterEngineReady) return;
    if (!isBeforeEngineReady) return;

    // Don't request if this move already has a cached result.
    if (explanationCache.current.has(currentNodeId)) return;

    // Don't request if the move already has an active request.
    if (explanationRequests.current.has(currentNodeId)) return;

    void loadMoveExplanation();
  }, [
    showAnalysis,
    showAvatar,
    currentNodeId,
    currentNode.move,
    parentNode,
    previousFen,
    moveAccuracy,
    isAfterEngineReady,
    isBeforeEngineReady,
    loadMoveExplanation,
  ]);

  // --------------------------------------------------
  // SAVE STATUS
````

### Board and avatar classification display (original lines 670-710)

````tsx
            <div className="mx-auto flex w-full max-w-2xl items-stretch gap-2.5 sm:gap-3.5 xl:max-w-[min(42rem,max(18rem,calc(100dvh-13.5rem)))]">
              <div className="min-w-0 flex-1">
                <ChessBoard
                  position={fen}
                  bestMove={showAnalysis ? bestMove : undefined}
                  moveAccuracy={chessMoveAccuracy}
                  lastMove={currentNode.move}
                  onPieceDrop={handlePieceDrop}
                  boardOrientation={boardOrientation}
                  showAccuracy={showAnalysis}
                />
              </div>

              {showAnalysis && (
                <EvalBar
                  evaluation={positionEvaluation}
                  mate={possibleMate ? Number(possibleMate) : null}
                  height="auto"
                  orientation={boardOrientation}
                />
              )}
            </div>
          </div>

          {/* Floating draggable & resizable AI Avatar window */}
          {showAvatar && (
            <AIAvatar
              moveId={currentNodeId}
              classification={moveAccuracy}
              commentary={avatarCommentary as AvatarCommentary | null}
              loading={avatarLoading}
              enabled={showAvatar}
              onClose={() => setShowAvatar(false)}
            />
          )}
        </div>

        {/* Right sidebar */}
        <aside className="flex h-[min(82dvh,52rem)] min-h-0 min-w-0 w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface xl:h-full">
          {/* Tabs */}
          <div className="flex shrink-0 border-b border-border">
````

### Review classification count display (original lines 1150-1228)

````tsx
                      moves={reviewGraphMoves}
                      currentNodeId={currentNodeId}
                      onSelectMove={(nodeId) => {
                        if (nodeId) goToNode(nodeId);
                      }}
                    />

                    {/* Move Classifications */}
                    <div className="rounded-xl border border-border/80 bg-background/75 p-3">
                      <div className="mb-2 grid grid-cols-[1fr_48px_48px] items-center gap-2 border-b border-border/70 pb-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                          Move classifications
                        </span>

                        <span className="text-center text-[11px] font-semibold text-muted">
                          White
                        </span>

                        <span className="text-center text-[11px] font-semibold text-muted">
                          Black
                        </span>
                      </div>

                      <div className="divide-y divide-border/35">
                        {(
                          [
                            "brilliant",
                            "great",
                            "best",
                            "book",
                            "good",
                            "inaccuracy",
                            "mistake",
                            "blunder",
                          ] as const
                        ).map((classification) => {
                          const whiteCount =
                            gameReview.review!.white.counts[classification];
                          const blackCount =
                            gameReview.review!.black.counts[classification];
                          const palette =
                            REVIEW_CLASSIFICATION_COLORS[classification];

                          return (
                            <div
                              key={classification}
                              className="grid grid-cols-[1fr_48px_48px] items-center gap-2 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="size-2.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: palette.color,
                                    boxShadow: `0 0 0 3px ${palette.tint}`,
                                  }}
                                  aria-hidden="true"
                                />

                                <span
                                  className="truncate text-xs font-medium capitalize"
                                  style={{ color: palette.color }}
                                >
                                  {classification}
                                </span>
                              </div>

                              <span
                                className={`text-center text-xs font-semibold tabular-nums ${whiteCount > 0
                                  ? "text-foreground"
                                  : "text-muted/45"
                                  }`}
                              >
                                {whiteCount}
                              </span>

                              <span
                                className={`text-center text-xs font-semibold tabular-nums ${blackCount > 0
                                  ? "text-foreground"
                                  : "text-muted/45"
````

## src/app/components/opening/OpeningTrainer.tsx

### Classification-to-board labels (original lines 55-72)

````tsx
import OpeningWeaknessesAIPanel from "./OpeningWeaknessesAIPanel";

const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const ACCURACY_LABELS: Record<Classification, MoveAccuracy> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

type TrainerTab = "lines" | "best-against" | "stats" | "traps" | "ai";
type TrainerMode = "learn" | "test" | "random-test";
type HintLevel = "none" | "piece" | "move";
````

### Opening line engine conversion, classification call, and wrong-move fallback (original lines 1400-1478)

````tsx

  // Choose active board display based on tab
  const isTrapBoardActive = activeTab === "traps" && Boolean(activeTrap);
  const isTrapPreviewActive = activeTab === "traps" && !activeTrap;
  const isStatsBoardActive = activeTab === "stats";
  const isAiBoardActive = activeTab === "ai";

  const activeBoardFen = isTrapBoardActive
    ? trapFen
    : isStatsBoardActive
      ? (statsPreview?.fen ?? studyFen)
      : isAiBoardActive || isTrapPreviewActive
        ? studyFen
        : boardFen;

  const activeBoardTurn: "w" | "b" =
    activeBoardFen.split(" ")[1] === "b" ? "b" : "w";
  const engineState = useChessEngine({
    fen: activeBoardFen,
    turn: activeBoardTurn,
  });

  // Classify the last valid played move along the opening line via Stockfish + Masters Book check.
  const lastLineStep =
    !hasWrongMove && stepIndex > 0 ? steps[stepIndex - 1] : null;
  const beforeLastLineFen =
    !hasWrongMove && stepIndex > 0
      ? stepIndex >= 2
        ? steps[stepIndex - 2].fenAfter
        : INITIAL_FEN
      : null;

  const classificationEngine = useChessEngine({
    fen: beforeLastLineFen ?? activeBoardFen,
    turn: lastLineStep?.color ?? activeBoardTurn,
  });

  const classificationMoves = useMemo(
    () =>
      classificationEngine.topMoves.map((move) => ({
        uci: move.move,
        score: move.evaluation * 100,
        mate: move.mate ?? null,
        pv: move.pv.split(" "),
      })),
    [classificationEngine.topMoves],
  );

  const classifiedLineMove = useMoveClassification({
    fen: beforeLastLineFen ?? activeBoardFen,
    playedMove: lastLineStep?.uci ?? "",
    color: lastLineStep?.color ?? activeBoardTurn,
    moves: classificationMoves,
    beforeEvaluation: classificationEngine.positionEvaluation * 100,
    beforeMate: classificationEngine.possibleMate
      ? Number(classificationEngine.possibleMate)
      : null,
    afterEvaluation: engineState.positionEvaluation * 100,
    afterMate: engineState.possibleMate
      ? Number(engineState.possibleMate)
      : null,
    scorePerspective: "white",
  });

  const genuineLineAccuracy: MoveAccuracy | undefined = hasWrongMove
    ? "Wrong"
    : lastLineStep && classifiedLineMove
      ? ACCURACY_LABELS[classifiedLineMove]
      : undefined;

  const canStepBack = !isAutoPlaying && (hasWrongMove || stepIndex > 0);
  const maxAllowedForward = mode === "learn" ? steps.length : maxReachedStep;
  const canStepForward =
    !isAutoPlaying && !hasWrongMove && stepIndex < maxAllowedForward;
  const canReset =
    !isAutoPlaying && (hasWrongMove || stepIndex > 0 || isComplete);

  const activeBoardProps = isTrapBoardActive
    ? {
````

## src/app/(main)/puzzles/page.tsx

### Independent puzzle move classifier (original lines 60-120)

````tsx
 * Classifies a correct player puzzle move as "Brilliant" only when it performs
 * a genuine material or mating sacrifice along the remaining solution line.
 */
function classifyPuzzleMove(
  fenBeforeMove: string,
  remainingSolution: string[],
): MoveAccuracy {
  if (remainingSolution.length < 2) {
    return "Best";
  }

  let sim: Chess;
  try {
    sim = new Chess(fenBeforeMove);
  } catch {
    return "Best";
  }

  const mover = sim.turn();
  const beforeDiff = getSideMaterialDiff(sim, mover);
  const firstUci = remainingSolution[0];
  const targetSquare = firstUci.slice(2, 4);

  let gainedByPlayed = 0;
  let lostOnReply = 0;
  let settledDiff: number | null = null;

  const limit = Math.min(remainingSolution.length, 8);

  for (let i = 0; i < limit; i++) {
    const uci = remainingSolution[i];

    try {
      const mv = sim.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] as PromotionPiece } : {}),
      });

      if (i === 0 && mv.captured) {
        gainedByPlayed = PUZZLE_PIECE_VALUE[mv.captured] ?? 0;
      }

      if (i === 1 && mv.captured && mv.to === targetSquare) {
        lostOnReply = PUZZLE_PIECE_VALUE[mv.captured] ?? 0;
      }

      if (i >= 1 && !mv.captured) {
        settledDiff = getSideMaterialDiff(sim, mover);
      }
    } catch {
      break;
    }
  }

  const materialSacrifice =
    settledDiff !== null && beforeDiff - settledDiff >= 2;
  const matingOrTacticalSacrifice =
    lostOnReply >= 3 && lostOnReply - gainedByPlayed >= 2;

  return materialSacrifice || matingOrTacticalSacrifice ? "Brilliant" : "Best";
````

### Solution playback classification (original lines 351-421)

````tsx
  const handleShowSolution = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome === "solved" ||
      puzzleOutcome === "solution" ||
      puzzleOutcome === "playing-solution"
    ) {
      return;
    }

    clearTimers();
    setIsWaitingOpponent(false);
    setHasWrongMove(false);
    setHintLevel("none");
    setPuzzleOutcome("playing-solution");
    setStatus("Playing solution...");

    const chess = chessRef.current;
    setPosition(chess.fen());
    setLastMove(lastValidMoveRef.current);
    setMoveAccuracy(lastValidAccuracyRef.current);

    const playNextSolutionMove = () => {
      const nextIndex = solutionIndexRef.current;
      const moveUci = puzzle.solution[nextIndex];

      if (!moveUci) {
        setPuzzleOutcome("solution");
        setStatus("Solution complete.");
        solutionTimerRef.current = null;
        return;
      }

      try {
        const fenBeforeMove = chess.fen();
        const from = moveUci.slice(0, 2);
        const to = moveUci.slice(2, 4);
        const promotion = moveUci[4] as PromotionPiece | undefined;
        const isPlayerTurn = nextIndex % 2 === 0;
        const accuracy: MoveAccuracy = isPlayerTurn
          ? classifyPuzzleMove(fenBeforeMove, puzzle.solution.slice(nextIndex))
          : "Best";

        chess.move({
          from,
          to,
          ...(promotion ? { promotion } : {}),
        });

        const played = { from, to };
        const isFinal = nextIndex + 1 >= puzzle.solution.length;

        lastValidMoveRef.current = played;
        lastValidAccuracyRef.current = accuracy;
        solutionIndexRef.current = nextIndex + 1;

        setPosition(chess.fen());
        setLastMove(played);
        setMoveAccuracy(accuracy);
        setSolutionStep(nextIndex + 1);

        if (isFinal) {
          setPuzzleOutcome("solution");
          setStatus("Solution complete.");
          solutionTimerRef.current = null;
          return;
        }

        solutionTimerRef.current = setTimeout(playNextSolutionMove, 650);
      } catch {
````

### Puzzle player/opponent move classifications and wrong-move fallback (original lines 431-560)

````tsx
  const handlePieceDrop = useCallback(
    (
      from: string,
      to: string,
      promotion: PromotionPiece = "q",
    ): boolean => {
      if (
        !puzzle ||
        !chessRef.current ||
        puzzleOutcome !== "playing" ||
        hasWrongMove ||
        isWaitingOpponent
      ) {
        return false;
      }

      const expectedMove = puzzle.solution[solutionIndexRef.current];
      if (!expectedMove) return false;

      const chess = chessRef.current;
      const hasPromotion = expectedMove.length === 5;
      const playedUci = hasPromotion ? `${from}${to}${promotion}` : `${from}${to}`;
      const isCorrect = playedUci === expectedMove;

      if (!isCorrect) {
        // Play onto a temporary board to show the wrong move + Blunder accuracy badge.
        const tempChess = new Chess(chess.fen());

        try {
          tempChess.move({
            from,
            to,
            promotion,
          });
        } catch {
          return false;
        }

        setPosition(tempChess.fen());
        setLastMove({ from, to });
        setMoveAccuracy("Blunder");
        setHasWrongMove(true);
        setHintLevel("none");
        setStatus("Incorrect move. Click Retry to try again.");
        return true;
      }

      const fenBeforeMove = chess.fen();
      const playerAccuracy = classifyPuzzleMove(
        fenBeforeMove,
        puzzle.solution.slice(solutionIndexRef.current),
      );

      try {
        chess.move({
          from,
          to,
          ...(expectedMove[4] ? { promotion: expectedMove[4] } : {}),
        });
      } catch {
        setStatus("Invalid move. Try again.");
        return false;
      }

      const playerMove = { from, to };
      const isFinalMove = solutionIndexRef.current + 1 >= puzzle.solution.length;

      lastValidMoveRef.current = playerMove;
      lastValidAccuracyRef.current = playerAccuracy;
      solutionIndexRef.current += 1;

      setPosition(chess.fen());
      setLastMove(playerMove);
      setMoveAccuracy(playerAccuracy);
      setSolutionStep(solutionIndexRef.current);
      setHintLevel("none");

      if (isFinalMove) {
        setPuzzleOutcome("solved");
        setStatus("Puzzle solved!");
        return true;
      }

      setIsWaitingOpponent(true);
      setStatus("Correct! Opponent is responding...");

      const opponentMove = puzzle.solution[solutionIndexRef.current];

      replyTimerRef.current = setTimeout(() => {
        try {
          const oppFrom = opponentMove.slice(0, 2);
          const oppTo = opponentMove.slice(2, 4);

          chess.move({
            from: oppFrom,
            to: oppTo,
            ...(opponentMove[4] ? { promotion: opponentMove[4] } : {}),
          });

          const oppPlayed = { from: oppFrom, to: oppTo };
          const oppAccuracy: MoveAccuracy = "Best";

          lastValidMoveRef.current = oppPlayed;
          lastValidAccuracyRef.current = oppAccuracy;
          solutionIndexRef.current += 1;

          setPosition(chess.fen());
          setLastMove(oppPlayed);
          setMoveAccuracy(oppAccuracy);
          setSolutionStep(solutionIndexRef.current);

          if (solutionIndexRef.current >= puzzle.solution.length) {
            setPuzzleOutcome("solved");
            setStatus("Puzzle solved!");
          } else {
            setStatus("Find the next move.");
          }
        } catch {
          setStatus("Something went wrong with this puzzle.");
        } finally {
          setIsWaitingOpponent(false);
          replyTimerRef.current = null;
        }
      }, 600);

      return true;
    },
    [hasWrongMove, isWaitingOpponent, puzzle, puzzleOutcome],
  );
````

## src/types/game-review.ts

````ts

import { Types } from "mongoose";
export const CLASSIFICATIONS = [
  "brilliant",
  "great",
  "best",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
  "book",
] as const;

export const PHASES = [
  "opening",
  "middlegame",
  "endgame",
] as const;


export interface PieceActivityAnalysis {
  score: number;
  sampledPositions: number;
  mobility: number;
  squareControl: number;
  centralization: number;
  coordination: number;
  outposts: number;
  restriction: number;
}

export type TacticalColor = "w" | "b";

export type TacticalEventType =
  | "offensive"
  | "defensive"
  | "accuracy"
  | "punishment";

export interface TacticalPlayEvent {
  ply: number;
  color: TacticalColor;
  type: TacticalEventType;
  score: number;
  weight: number;
  bestMoveUci: string;
  playedMoveUci: string;
  evaluationLoss: number;
  description: string;
}

export interface TacticalPlayAnalysis {
  // null means there were no measurable tactical opportunities.
  score: number | null;

  opportunities: number;
  successful: number;
  missed: number;
  defensiveResources: number;
  tacticalErrors: number;

  offensive: number | null;
  defensive: number | null;
  accuracy: number | null;
  punishment: number | null;

  sampledPositions: number;
  events: TacticalPlayEvent[];
}
export interface ExchangeQualityAnalysis {
  score?: number;
  totalExchanges: number;
  favorable: number;
  equal: number;
  unfavorable: number;
}

export interface PawnStructureAnalysis {
  score?: number;
  sampledPositions: number;
  doubledPawns: number;
  isolatedPawns: number;
  backwardPawns: number;
  passedPawns: number;
  connectedPawns: number;
  pawnIslands: number;
}

export interface GameMetricAnalysis {
  score?: number;
}

export interface GameAnalysisBreakdown {
    pieceActivity: PieceActivityAnalysis;
    tacticalPlay: TacticalPlayAnalysis;
    exchangeQuality: ExchangeQualityAnalysis;
    pawnStructure: PawnStructureAnalysis;
    kingSafety: Record<string, unknown>;
    positionalPlay: Record<string, unknown>;
    spaceControl: Record<string, unknown>;
    development: Record<string, unknown>;
}

export const PAWN_STRUCTURE_FEATURES = [
  "doubledPawns",
  "isolatedPawns",
  "backwardPawns",
  "passedPawns",
  "connectedPawns",
  "pawnIslands",
] as const;
// ─── Move classification ─────────────────────────────────────

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "book";

// ─── Game phase ──────────────────────────────────────────────

export type GamePhase =
  | "opening"
  | "middlegame"
  | "endgame";


// ─── Review status ───────────────────────────────────────────

export type GameReviewStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

// ─── Classification counts ───────────────────────────────────

export type ClassificationCounts = Record<
  MoveClassification,
  number
>;

// ─── Phase statistics ────────────────────────────────────────

export interface PhaseReviewStats {
  accuracy: number;
  moveCount: number;
  counts: ClassificationCounts;
}

export interface PlayerPhaseReview {
  opening: PhaseReviewStats;
  middlegame: PhaseReviewStats;
  endgame: PhaseReviewStats;
}

// ─── Individual move review ──────────────────────────────────

export interface GameReviewMove {
  nodeId: string;
  ply: number;
  classification: MoveClassification;

  // Phase of the position before this move.
  phase: GamePhase;

  // All evaluations use White's perspective, in centipawns.
  evaluationBeforeWhiteCp: number;
  evaluationAfterWhiteCp: number;

  // Expected-points loss from the mover's perspective.
  expectedPointsLoss: number;

  bestMoveUci: string;
  bestLineUci: string[];


  // Optional explanation of the identified mistake.
  mistakeExplanation?: string;
}

// ─── Player review ───────────────────────────────────────────

export interface PlayerReview {
  accuracy: number;
  counts: ClassificationCounts;
  phases: PlayerPhaseReview;
   analysis: GameAnalysisBreakdown;
}

// ─── Pawn structure analysis ─────────────────────────────────

export type PawnStructureFeatureType =
  | "doubledPawns"
  | "isolatedPawns"
  | "backwardPawns"
  | "passedPawns"
  | "connectedPawns"
  | "pawnIslands";

export interface PawnStructureFeature {
  type: PawnStructureFeatureType;
  color: "white" | "black";
  squares: string[];
  description: string;
}

export interface PawnStructureSnapshot {
  // Game-tree node associated with this position.
  nodeId: string;

  ply: number;

  // FEN of the selected position.
  fen: string;

  features: PawnStructureFeature[];
}

// ─── Critical moments ────────────────────────────────────────

export interface CriticalMoment {
  nodeId: string;
  ply: number;

  // FEN before the critical move.
  // Loading this position allows the user to replay the move.
  fen: string;

  // Side whose turn it is in the FEN position.
  sideToMove: "white" | "black";

  // Move played from this position.
  moveUci: string;

  // Why this position is considered critical.
  reason: string;

  classification?: MoveClassification;

  evaluationBeforeWhiteCp: number;
  evaluationAfterWhiteCp: number;
}

// ─── AI game report ──────────────────────────────────────────

export interface GameAIReport {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  generatedAt: Date;
}

// ─── Complete game review document ───────────────────────────

export interface GameReview {
  gameId: Types.ObjectId;
  userId: Types.ObjectId;

  // Hash of starting FEN + ordered main-line UCI moves.
  mainlineSignature: string;

  engineVersion: string;
  analysisVersion: number;
  depth: number;
  multiPV: number;

  status: GameReviewStatus;
  analyzedPositions: number;
  totalPositions: number;
  failureReason?: string;

  // Overall player statistics.
  white: PlayerReview;
  black: PlayerReview;

  // Detailed move-by-move analysis.
  moves: GameReviewMove[];

  // Selected positions with pawn structure information.
  pawnStructures: PawnStructureSnapshot[];

  // Important positions users can revisit.
  criticalMoments: CriticalMoment[];

  // Generated after the analysis data is available.
  aiReport?: GameAIReport;

  createdAt?: Date;
  updatedAt?: Date;
}

// ─── Save review input ───────────────────────────────────────

export interface SaveGameReviewInput {
  engineVersion: string;
  analysisVersion: number;
  depth: number;
  multiPV: number;

  whiteAccuracy: number;
  blackAccuracy: number;

  // Phase statistics for each player.
  whitePhases: PlayerPhaseReview;
  blackPhases: PlayerPhaseReview;

  moves: GameReviewMove[];
  whiteAnalysis: GameAnalysisBreakdown;
blackAnalysis: GameAnalysisBreakdown;

  pawnStructures: PawnStructureSnapshot[];
  criticalMoments: CriticalMoment[];

  aiReport?: GameAIReport;
}
````

## src/app/hooks/review/useGameReview.ts

````ts

"use client";

import axios from "axios";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import type { VariationNode } from "@/types/chess/game";

import type {
    ClassificationCounts,
    CriticalMoment,
    GameAIReport,
    GameReviewMove,
    GameReviewStatus,
    MoveClassification,
    PawnStructureSnapshot,
    PlayerReview,
    SaveGameReviewInput,
} from "@/types/game-review";

// --------------------------------------------------
// API RESPONSE TYPES
// --------------------------------------------------

export interface ReviewGraphMove {
    nodeId: string;
    ply: number;
    classification: MoveClassification;
    evaluationBeforeWhiteCp: number;
    evaluationAfterWhiteCp: number;
}

export interface GameReviewSummary {
    depth: number;
    white: {
        accuracy: number;
        counts: ClassificationCounts;
    };

    black: {
        accuracy: number;
        counts: ClassificationCounts;
    };

    moves: ReviewGraphMove[];
}

export interface GameReviewDetails {
    _id: string;
    gameId: string;
    mainlineSignature: string;

    engineVersion: string;
    analysisVersion: number;
    depth: number;
    multiPV: number;

    status: GameReviewStatus;

    analyzedPositions: number;
    totalPositions: number;

    white: PlayerReview;
    black: PlayerReview;

    moves: GameReviewMove[];

    pawnStructures: PawnStructureSnapshot[];
    criticalMoments: CriticalMoment[];

    aiReport?: GameAIReport;

    createdAt: string;
    updatedAt: string;
}

export type ReviewReason =
    | "not_found"
    | "mainline_changed"
    | "analysis_version_changed"
    | "incomplete"
    | null;

export type ReviewStatus =
    | "idle"
    | "loading"
    | "ready"
    | "needs-analysis"
    | "saving"
    | "error";

export type DetailsStatus =
    | "idle"
    | "loading"
    | "ready"
    | "error";

interface UseGameReviewOptions {
    gameId: string | null;
    nodes: Record<string, VariationNode>;
}

interface ReviewApiResponse<T> {
    review: T | null;
    needsAnalysis: boolean;
    reason: ReviewReason;
}

interface DetailsRequest {
    key: string;
    promise: Promise<GameReviewDetails | null>;
}

// --------------------------------------------------
// MAINLINE SIGNATURE
// --------------------------------------------------

function createMainlinePayload(
    nodes: Record<string, VariationNode>
): string | null {
    const root = nodes.root;

    if (!root) return null;

    const moves: string[] = [];
    const visited = new Set<string>(["root"]);

    let currentNode = root;

    while (currentNode.mainChildId) {
        const childId = currentNode.mainChildId;

        if (visited.has(childId)) {
            throw new Error("Cycle detected in the game mainline.");
        }

        const child = nodes[childId];

        if (!child) {
            throw new Error(`Mainline node "${childId}" not found.`);
        }

        if (child.parentId !== currentNode.id || !child.move) {
            throw new Error(`Invalid mainline node "${childId}".`);
        }

        const move = child.move;

        moves.push(
            `${move.from}${move.to}${move.promotion ?? ""}`
        );

        visited.add(childId);
        currentNode = child;
    }

    return JSON.stringify({
        startingFen: root.fen,
        moves,
    });
}

async function createSignature(payload: string): Promise<string> {
    const encoded = new TextEncoder().encode(payload);

    const hashBuffer = await window.crypto.subtle.digest(
        "SHA-256",
        encoded
    );

    return Array.from(new Uint8Array(hashBuffer))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

// --------------------------------------------------
// RESPONSE HELPERS
// --------------------------------------------------

function toSummary(
    details: GameReviewDetails
): GameReviewSummary {
    return {
        depth: details.depth,
        white: {
            accuracy: details.white.accuracy,
            counts: details.white.counts,
        },

        black: {
            accuracy: details.black.accuracy,
            counts: details.black.counts,
        },

        moves: details.moves.map((move) => ({
            nodeId: move.nodeId,
            ply: move.ply,
            classification: move.classification,
            evaluationBeforeWhiteCp: move.evaluationBeforeWhiteCp,
            evaluationAfterWhiteCp: move.evaluationAfterWhiteCp,
        })),
    };
}

// --------------------------------------------------
// HOOK
// --------------------------------------------------

export function useGameReview({
    gameId,
    nodes,
}: UseGameReviewOptions) {
    // ----------------------------------------------
    // OVERVIEW STATE
    // ----------------------------------------------

    const [review, setReview] =
        useState<GameReviewSummary | null>(null);

    const [status, setStatus] =
        useState<ReviewStatus>("idle");

    const [reason, setReason] =
        useState<ReviewReason>(null);

    const [error, setError] =
        useState<string | null>(null);

    // ----------------------------------------------
    // DETAILED REPORT STATE
    // ----------------------------------------------

    const [detailedReview, setDetailedReview] =
        useState<GameReviewDetails | null>(null);

    const [detailsStatus, setDetailsStatus] =
        useState<DetailsStatus>("idle");

    const [detailsError, setDetailsError] =
        useState<string | null>(null);

    // ----------------------------------------------
    // SIGNATURE STATE
    // ----------------------------------------------

    const [mainlineSignature, setMainlineSignature] =
        useState<string | null>(null);

    // ----------------------------------------------
    // REQUEST CONTROL
    // ----------------------------------------------

    const summaryRequestIdRef = useRef(0);
    const detailsRequestIdRef = useRef(0);
    const saveRequestIdRef = useRef(0);

    const detailsRequestRef = useRef<DetailsRequest | null>(null);

    // ----------------------------------------------
    // MAINLINE PAYLOAD
    // ----------------------------------------------

    const mainlinePayload = useMemo(() => {
        try {
            return createMainlinePayload(nodes);
        } catch (error) {
            console.error("INVALID GAME MAINLINE:", error);
            return null;
        }
    }, [nodes]);

    // ----------------------------------------------
    // REQUEST KEY
    // ----------------------------------------------

    const requestKey = useMemo(
        () =>
            gameId && mainlinePayload
                ? `${gameId}:${mainlinePayload}`
                : null,
        [gameId, mainlinePayload]
    );

    // ----------------------------------------------
    // FETCH OVERVIEW
    // ----------------------------------------------

    const refreshReview = useCallback(async (): Promise<
        GameReviewSummary | null
    > => {
        if (!gameId || !mainlinePayload) {
            return null;
        }

        const requestId = ++summaryRequestIdRef.current;

        try {
            setStatus("loading");
            setError(null);

            setReview(null);
            setReason(null);

            setDetailedReview(null);
            setDetailsStatus("idle");
            setDetailsError(null);

            detailsRequestRef.current = null;
            detailsRequestIdRef.current++;

            const signature = await createSignature(mainlinePayload);

            if (requestId !== summaryRequestIdRef.current) {
                return null;
            }

            setMainlineSignature(signature);

            const response = await axios.get<
                ReviewApiResponse<GameReviewSummary>
            >(`/api/games/${gameId}/review`);

            if (requestId !== summaryRequestIdRef.current) {
                return null;
            }

            const data = response.data;

            if (data.needsAnalysis || !data.review) {
                setReview(null);
                setReason(data.reason);
                setStatus("needs-analysis");

                return null;
            }

            setReview(data.review);
            setReason(null);
            setStatus("ready");

            return data.review;
        } catch (err) {
            if (requestId !== summaryRequestIdRef.current) {
                return null;
            }

            console.error("LOAD GAME REVIEW ERROR:", err);

            setReview(null);

            setError(
                axios.isAxiosError(err)
                    ? err.response?.data?.error ??
                    "Failed to load game review."
                    : "Failed to load game review."
            );

            setStatus("error");

            return null;
        }
    }, [gameId, mainlinePayload]);

    // ----------------------------------------------
    // FETCH DETAILED REPORT
    // ----------------------------------------------

    const fetchDetailedReview = useCallback(async (): Promise<
        GameReviewDetails | null
    > => {
        if (!gameId || !requestKey) {
            return null;
        }

        // Reuse cached detailed report.
        if (detailedReview) {
            return detailedReview;
        }

        // Reuse an existing in-flight request.
        if (detailsRequestRef.current?.key === requestKey) {
            return detailsRequestRef.current.promise;
        }

        const requestId = ++detailsRequestIdRef.current;

        setDetailsStatus("loading");
        setDetailsError(null);

        const promise = (async () => {
            try {
                const response = await axios.get<
                    ReviewApiResponse<GameReviewDetails>
                >(`/api/games/${gameId}/review?view=details`);

                if (requestId !== detailsRequestIdRef.current) {
                    return null;
                }

                const data = response.data;

                if (data.needsAnalysis || !data.review) {
                    setDetailsStatus("idle");

                    setDetailsError(
                        "The detailed review is no longer available."
                    );

                    if (data.reason) {
                        setReason(data.reason);
                        setStatus("needs-analysis");
                        setReview(null);
                        setDetailedReview(null);
                    }

                    return null;
                }

                setDetailedReview(data.review);
                setDetailsStatus("ready");

                return data.review;
            } catch (err) {
                if (requestId !== detailsRequestIdRef.current) {
                    return null;
                }

                console.error("LOAD DETAILED REVIEW ERROR:", err);

                setDetailsStatus("error");

                setDetailsError(
                    axios.isAxiosError(err)
                        ? err.response?.data?.error ??
                        "Failed to load detailed report."
                        : "Failed to load detailed report."
                );

                return null;
            } finally {
                if (
                    detailsRequestRef.current?.key === requestKey &&
                    requestId === detailsRequestIdRef.current
                ) {
                    detailsRequestRef.current = null;
                }
            }
        })();

        detailsRequestRef.current = {
            key: requestKey,
            promise,
        };

        return promise;
    }, [gameId, requestKey, detailedReview]);

    // ----------------------------------------------
    // LOAD OVERVIEW WHEN GAME OR MAINLINE CHANGES
    // ----------------------------------------------

    useEffect(() => {
        const summaryRequestId = summaryRequestIdRef;

        if (!gameId || !mainlinePayload) {
            summaryRequestId.current++;
            detailsRequestIdRef.current++;
            saveRequestIdRef.current++;

            setReview(null);
            setDetailedReview(null);

            setStatus("idle");
            setDetailsStatus("idle");

            setReason(null);
            setError(null);
            setDetailsError(null);
            setMainlineSignature(null);

            detailsRequestRef.current = null;

            return;
        }

        void refreshReview();

        return () => {
            summaryRequestId.current++;
            detailsRequestIdRef.current++;
            saveRequestIdRef.current++;

            detailsRequestRef.current = null;
        };
    }, [gameId, mainlinePayload, refreshReview]);

    // ----------------------------------------------
    // SAVE COMPLETED ANALYSIS
    // ----------------------------------------------

    const saveReview = useCallback(
        async (data: SaveGameReviewInput) => {
            if (!gameId || !mainlinePayload) {
                throw new Error("Game or mainline is not available.");
            }

            const requestId = ++saveRequestIdRef.current;

            try {
                setStatus("saving");
                setError(null);

                const signature = await createSignature(mainlinePayload);

                if (requestId !== saveRequestIdRef.current) {
                    throw new Error("Review save was cancelled.");
                }

                const response = await axios.post(
                    `/api/games/${gameId}/review`,
                    {
                        ...data,
                        mainlineSignature: signature,
                    }
                );

                if (requestId !== saveRequestIdRef.current) {
                    throw new Error("A newer review save has started.");
                }

                const savedReview =
                    response.data.review as GameReviewDetails;

                setReview(toSummary(savedReview));

                // POST already returned the complete review.
                // No additional details request is needed.
                setDetailedReview(savedReview);
                setDetailsStatus("ready");
                setDetailsError(null);

                setMainlineSignature(signature);
                setReason(null);
                setStatus("ready");

                return savedReview;
            } catch (err) {
                if (requestId !== saveRequestIdRef.current) {
                    throw err;
                }

                console.error("SAVE GAME REVIEW ERROR:", err);

                const message = axios.isAxiosError(err)
                    ? err.response?.data?.error ??
                    "Failed to save game review."
                    : err instanceof Error
                        ? err.message
                        : "Failed to save game review.";

                setError(message);

                if (
                    axios.isAxiosError(err) &&
                    err.response?.status === 409
                ) {
                    setReview(null);
                    setDetailedReview(null);

                    setDetailsStatus("idle");
                    setReason("mainline_changed");
                    setStatus("needs-analysis");
                } else {
                    setStatus("error");
                }

                throw err;
            }
        },
        [gameId, mainlinePayload]
    );

    // ----------------------------------------------
    // RETURN
    // ----------------------------------------------

    const isAvailable = Boolean(gameId && mainlinePayload);

    return {
        // Overview
        review: isAvailable ? review : null,
        status: isAvailable ? status : "idle",
        reason: isAvailable ? reason : null,
        error: isAvailable ? error : null,

        // Detailed report
        detailedReview: isAvailable ? detailedReview : null,
        detailsStatus: isAvailable ? detailsStatus : "idle",
        detailsError: isAvailable ? detailsError : null,

        // Signature
        mainlineSignature:
            isAvailable ? mainlineSignature : null,

        // Flags
        isLoading:
            isAvailable && status === "loading",

        isReady:
            isAvailable && status === "ready",

        needsAnalysis:
            isAvailable && status === "needs-analysis",

        isSaving:
            isAvailable && status === "saving",

        isDetailsLoading:
            isAvailable && detailsStatus === "loading",

        isDetailsReady:
            isAvailable && detailsStatus === "ready",

        // Actions
        saveReview,
        refreshReview,
        fetchDetailedReview,
    };
}
````

## src/backend/lib/game-review/getGameReview.ts

````ts

import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { connectDB } from "@/backend/lib/mongodb";
import { getMainline } from "@/backend/lib/games/getMainline";

import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import { REVIEW_DEPTH } from "@/backend/lib/game-review/config";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface AuthUser {
  userId: string;
}

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

// Keep this synchronized with the analysis version
// used by the review analysis pipeline.
const ANALYSIS_VERSION = 1;

// --------------------------------------------------
// GET GAME REVIEW
// --------------------------------------------------

export async function getGameReview(
  request: Request,
  user: AuthUser,
  context: RouteContext
) {
  try {
    await connectDB();

    const { gameId } = await context.params;

    // ----------------------------------------------
    // VALIDATE GAME ID
    // ----------------------------------------------

    if (!mongoose.isValidObjectId(gameId)) {
      return NextResponse.json(
        { error: "Invalid game ID." },
        { status: 400 }
      );
    }

    // ----------------------------------------------
    // DETERMINE REQUESTED VIEW
    // ----------------------------------------------

    const searchParams = new URL(request.url).searchParams;
    const view = searchParams.get("view") ?? "summary";

    if (view !== "summary" && view !== "details") {
      return NextResponse.json(
        { error: "Invalid review view." },
        { status: 400 }
      );
    }

    // ----------------------------------------------
    // VERIFY GAME OWNERSHIP
    // ----------------------------------------------

    const game = await Game.findOne({
      _id: gameId,
      userId: user.userId,
    });

    if (!game) {
      return NextResponse.json(
        { error: "Game not found." },
        { status: 404 }
      );
    }

    // ----------------------------------------------
    // VERIFY MAINLINE SIGNATURE
    // ----------------------------------------------

    const gameData = game.toObject({
      flattenMaps: true,
    });

    const mainline = getMainline(gameData.nodes);

    const currentSignature = createHash("sha256")
      .update(mainline.signaturePayload)
      .digest("hex");

    // ----------------------------------------------
    // FETCH REVIEW
    // ----------------------------------------------

    const reviewQuery = GameReview.findOne({
      gameId: game._id,
      userId: user.userId,
    });

    // ----------------------------------------------
    // SUMMARY PROJECTION
    // ----------------------------------------------

    if (view === "summary") {
      reviewQuery.select({
        mainlineSignature: 1,
        analysisVersion: 1,
        depth: 1,
        status: 1,

        // Overall player performance.
        "white.accuracy": 1,
        "white.counts": 1,
        "white.analysis": 1,

        "black.accuracy": 1,
        "black.counts": 1,
        "black.analysis": 1,

        // Move information for the evaluation graph.
        "moves.nodeId": 1,
        "moves.ply": 1,
        "moves.classification": 1,
        "moves.evaluationBeforeWhiteCp": 1,
        "moves.evaluationAfterWhiteCp": 1,
      });
    }

    // Details view intentionally retrieves the full document.
    const review = await reviewQuery.lean();

    // ----------------------------------------------
    // CHECK REVIEW EXISTENCE
    // ----------------------------------------------

    if (!review) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "not_found",
      });
    }

    // ----------------------------------------------
    // CHECK MAINLINE SIGNATURE
    // ----------------------------------------------

    if (review.mainlineSignature !== currentSignature) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "mainline_changed",
      });
    }

    // ----------------------------------------------
    // CHECK ANALYSIS VERSION
    // ----------------------------------------------

    if (review.analysisVersion !== ANALYSIS_VERSION) {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "analysis_version_changed",
      });
    }

    // ----------------------------------------------
    // CHECK REVIEW STATUS
    // ----------------------------------------------

    if (review.status !== "completed") {
      return NextResponse.json({
        review: null,
        needsAnalysis: true,
        reason: "incomplete",
      });
    }

    // ----------------------------------------------
    // RETURN COMPLETE REVIEW
    // ----------------------------------------------

    if (view === "details") {
      return NextResponse.json({
        review,
        needsAnalysis: false,
        reason: null,
      });
    }

    // ----------------------------------------------
    // RETURN LIGHTWEIGHT SUMMARY
    // ----------------------------------------------

    return NextResponse.json({
      review: {
        depth: review.depth ?? REVIEW_DEPTH,
        white: {
          ...review.white,
          analysis: review.white.analysis,
        },

        black: {
          ...review.black,
          analysis: review.black.analysis,
        },

        moves: review.moves.map((move) => ({
          nodeId: move.nodeId,
          ply: move.ply,
          classification: move.classification,

          evaluationBeforeWhiteCp:
            move.evaluationBeforeWhiteCp,

          evaluationAfterWhiteCp:
            move.evaluationAfterWhiteCp,
        })),
      },

      needsAnalysis: false,
      reason: null,
    });
  } catch (error) {
    console.error("GET GAME REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to retrieve game review." },
      { status: 500 }
    );
  }
}
````

## src/backend/lib/game-review/saveGameReview.ts

### Review request schema: classification and expected-points loss (original lines 1-60)

````tsx

import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";

import { getMainline } from "@/backend/lib/games/getMainline";
import { connectDB } from "@/backend/lib/mongodb";

import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

import {
  CLASSIFICATIONS,
  PAWN_STRUCTURE_FEATURES,
  PHASES,
} from "@/types/game-review";

import type {
  MoveClassification,
} from "@/types/game-review";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface AuthUser {
  userId: string;
}

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

// --------------------------------------------------
// VALIDATION SCHEMAS
// --------------------------------------------------

const reviewMoveSchema = z.object({
  nodeId: z.string().min(1),
  ply: z.number().int().positive(),

  classification: z.enum(CLASSIFICATIONS),

  phase: z.enum(PHASES),

  mistakeExplanation: z
    .string()
    .max(1000)
    .optional(),

  evaluationBeforeWhiteCp: z.number(),
  evaluationAfterWhiteCp: z.number(),

  expectedPointsLoss: z.number().min(0).max(1),

  bestMoveUci: z.string().min(1),
  bestLineUci: z.array(z.string()),
});
````

### Classification count and phase-stat defaults (original lines 298-327)

````tsx
function createEmptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    book: 0,
  };
}

function createEmptyPhaseStats() {
  return {
    accuracy: 0,
    moveCount: 0,
    counts: createEmptyCounts(),
  };
}

function createEmptyPlayerPhases() {
  return {
    opening: createEmptyPhaseStats(),
    middlegame: createEmptyPhaseStats(),
    endgame: createEmptyPhaseStats(),
  };
}

// --------------------------------------------------
````

### Review move alignment, count aggregation, and persisted classification fields (original lines 405-525)

````tsx
          error: "The game's mainline has changed.",
          code: "MAINLINE_CHANGED",
        },
        { status: 409 },
      );
    }

    // ------------------------------------------
    // VERIFY MOVE COUNT
    // ------------------------------------------

    if (data.moves.length !== mainline.moves.length) {
      return NextResponse.json(
        {
          error: "Review move count does not match the game mainline.",
        },
        { status: 400 },
      );
    }

    // ------------------------------------------
    // INITIALIZE STATISTICS
    // ------------------------------------------

    const whiteCounts = createEmptyCounts();
    const blackCounts = createEmptyCounts();

    const whitePhases = createEmptyPlayerPhases();
    const blackPhases = createEmptyPlayerPhases();

    // ------------------------------------------
    // VERIFY MOVES AND CALCULATE COUNTS
    // ------------------------------------------

    for (let i = 0; i < mainline.moves.length; i++) {
      const actualMove = mainline.moves[i];
      const reviewedMove = data.moves[i];

      if (
        reviewedMove.nodeId !== actualMove.nodeId ||
        reviewedMove.ply !== actualMove.ply
      ) {
        return NextResponse.json(
          {
            error: "Review moves do not match the game mainline.",
            invalidPly: reviewedMove.ply,
          },
          { status: 400 },
        );
      }

      const isWhite = actualMove.move.color === "w";

      const playerCounts = isWhite
        ? whiteCounts
        : blackCounts;

      const playerPhases = isWhite
        ? whitePhases
        : blackPhases;

      // Overall classification counts.
      playerCounts[reviewedMove.classification]++;

      // Phase-specific statistics.
      const phaseStats = playerPhases[reviewedMove.phase];

      phaseStats.moveCount++;

      phaseStats.counts[reviewedMove.classification]++;
    }

    // ------------------------------------------
    // APPLY PHASE ACCURACY
    // ------------------------------------------

    const phaseAccuracyByColor = {
      white: data.whitePhases,
      black: data.blackPhases,
    };

    const playerPhasesByColor = {
      white: whitePhases,
      black: blackPhases,
    };

    for (const color of ["white", "black"] as const) {
      for (const phase of PHASES) {
        playerPhasesByColor[color][phase].accuracy =
          playerPhasesByColor[color][phase].moveCount > 0
            ? phaseAccuracyByColor[color][phase].accuracy
            : 0;
      }
    }

    // ------------------------------------------
    // PREPARE MOVES FOR DATABASE
    // ------------------------------------------

    const moves = data.moves.map((move) => ({
      nodeId: move.nodeId,
      ply: move.ply,
      classification: move.classification,
      phase: move.phase,
      mistakeExplanation: move.mistakeExplanation,

      evaluationBeforeWhiteCp: move.evaluationBeforeWhiteCp,
      evaluationAfterWhiteCp: move.evaluationAfterWhiteCp,

      expectedPointsLoss: move.expectedPointsLoss,

      bestMoveUci: move.bestMoveUci,
      bestLineUci: move.bestLineUci,
    }));

    // ------------------------------------------
    // PREPARE REVIEW UPDATE
    // ------------------------------------------

    const updateSet: Record<string, unknown> = {
      mainlineSignature: currentSignature,
````

### Review upsert and response (original lines 560-610)

````tsx
      criticalMoments: data.criticalMoments,
    };

    // Only save the AI report when one was supplied.
    if (data.aiReport) {
      updateSet.aiReport = data.aiReport;
    }

    // ------------------------------------------
    // SAVE REVIEW
    // ------------------------------------------

    const updateQuery: {
      $set: Record<string, unknown>;
      $unset: Record<string, 1>;
    } = {
      $set: updateSet,

      $unset: {
        failureReason: 1,
      },
    };

    // Remove an older report if this new review
    // has not generated its AI report yet.
    if (!data.aiReport) {
      updateQuery.$unset.aiReport = 1;
    }

    const review = await GameReview.findOneAndUpdate(
      {
        gameId: game._id,
        userId: user.userId,
      },
      updateQuery,
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    return NextResponse.json({
      success: true,
      review,
    });
  } catch (error) {
    console.error("SAVE GAME REVIEW ERROR:", error);

    return NextResponse.json(
````

## src/backend/models/GameReview.ts

### Persisted classification count schema (original lines 29-49)

````tsx
import mongoose, {
  Schema,
  model,
  models,
} from "mongoose";

// --------------------------------------------------
// CLASSIFICATION COUNTS
// --------------------------------------------------

const classificationCountsSchema = new Schema<ClassificationCounts>(
  {
    brilliant: { type: Number, default: 0, min: 0 },
    great: { type: Number, default: 0, min: 0 },
    best: { type: Number, default: 0, min: 0 },
    good: { type: Number, default: 0, min: 0 },
    inaccuracy: { type: Number, default: 0, min: 0 },
    mistake: { type: Number, default: 0, min: 0 },
    blunder: { type: Number, default: 0, min: 0 },
    book: { type: Number, default: 0, min: 0 },
  },
````

### Persisted per-move classification and score fields (original lines 525-580)

````tsx

const moveReviewSchema = new Schema<GameReviewMove>(
  {
    nodeId: {
      type: String,
      required: true,
    },

    ply: {
      type: Number,
      required: true,
      min: 1,
    },

    classification: {
      type: String,
      enum: CLASSIFICATIONS,
      required: true,
    },

    phase: {
      type: String,
      enum: PHASES,
      required: true,
    },

    mistakeExplanation: {
      type: String,
      maxlength: 1000,
    },

    evaluationBeforeWhiteCp: {
      type: Number,
      required: true,
    },

    evaluationAfterWhiteCp: {
      type: Number,
      required: true,
    },

    expectedPointsLoss: {
      type: Number,
      required: true,
      min: 0,
    },

    bestMoveUci: {
      type: String,
      required: true,
    },

    bestLineUci: {
      type: [String],
      default: [],
    },
````

### Critical-moment classification schema (original lines 675-705)

````tsx
      required: true,
    },

    moveUci: {
      type: String,
      required: true,
    },

    reason: {
      type: String,
      required: true,
      maxlength: 500,
    },

    classification: {
      type: String,
      enum: CLASSIFICATIONS,
    },

    evaluationBeforeWhiteCp: {
      type: Number,
      required: true,
    },

    evaluationAfterWhiteCp: {
      type: Number,
      required: true,
    },
  },
  {
    _id: false,
````

## src/backend/lib/game-review/criticalMoments/criticalMomentAnalysis.ts

````ts

import type {
    CriticalMoment,
    MoveClassification,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

// --------------------------------------------------
// CRITICAL MOMENT REASON
// --------------------------------------------------

export function getCriticalMomentReason(
    classification: MoveClassification,
    expectedPointsLoss: number,
    evaluationBeforeWhiteCp: number,
    evaluationAfterWhiteCp: number,
): string | null {
    const evaluationSwing = Math.abs(
        evaluationAfterWhiteCp - evaluationBeforeWhiteCp,
    );

    if (classification === "blunder") {
        return "A major evaluation loss classified as a blunder.";
    }

    if (classification === "mistake") {
        return "A significant evaluation loss classified as a mistake.";
    }

    if (classification === "inaccuracy") {
        return "An inaccurate move that reduced the position's evaluation.";
    }

    if (expectedPointsLoss >= 0.12) {
        return "A substantial change in expected points.";
    }

    if (evaluationSwing >= 200) {
        return "A major change in the engine evaluation.";
    }

    return null;
}

// --------------------------------------------------
// CREATE CRITICAL MOMENT
// --------------------------------------------------

export function createCriticalMoment(
    move: MainlineData["moves"][number],
    classification: MoveClassification,
    evaluationBeforeWhiteCp: number,
    evaluationAfterWhiteCp: number,
    expectedPointsLoss: number,
): CriticalMoment | null {
    const reason = getCriticalMomentReason(
        classification,
        expectedPointsLoss,
        evaluationBeforeWhiteCp,
        evaluationAfterWhiteCp,
    );

    if (!reason) return null;

    return {
        nodeId: move.nodeId,
        ply: move.ply,
        fen: move.beforeFen,
        sideToMove:
            move.move.color === "w" ? "white" : "black",
        moveUci: move.uci,
        reason: "AI Coach explanation is unavailable for this position.",
        classification,
        evaluationBeforeWhiteCp,
        evaluationAfterWhiteCp,
    };
}
````

## src/backend/lib/game-review/criticalMoments/criticalMomentExplanation.ts

````ts

import type {
    ExplainMoveRequest,
} from "@/backend/ai/validation/moveExplanation-validation";

import type {
    MoveClassification,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

import type {
    CandidateMove,
} from "@/app/hooks/chess/useMoveClassification";

import {
    REVIEW_DEPTH,
} from "@/backend/lib/game-review/config";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface EnginePosition {
    candidates: CandidateMove[];
    best: CandidateMove;
}

interface BuildCriticalMomentExplanationInput {
    move: MainlineData["moves"][number];
    classification: MoveClassification;
    afterPosition: EnginePosition;
    previousMoves: string[];
}

// --------------------------------------------------
// BUILD AI COACH REQUEST
// --------------------------------------------------

export function buildCriticalMomentExplanationRequest({
    move,
    classification,
    afterPosition,
    previousMoves,
}: BuildCriticalMomentExplanationInput): ExplainMoveRequest {
    return {
        position: {
            fenBefore: move.beforeFen,
            fenAfter: move.afterFen,
        },

        playedMove: {
            san: move.move.san,
            uci: move.uci,
            color: move.move.color === "w" ? "white" : "black",
        },

        engineAfter: {
            positionEvaluation: afterPosition.best.score,
            possibleMate: afterPosition.best.mate,
            depth: REVIEW_DEPTH,
            bestLine: afterPosition.best.pv.join(" "),

            topMoves: afterPosition.candidates
                .slice(0, 10)
                .map((candidate, index) => ({
                    multipv: index + 1,
                    move: candidate.uci,
                    pv: candidate.pv.join(" "),
                    evaluation: candidate.score,
                    mate: candidate.mate,
                })),
        },

        classification,
        previousMoves: previousMoves.slice(-20),
    };
}
````

## src/backend/lib/chess/tacticalPlay.ts

### Win-percentage and expected-points-loss calculations (original lines 80-140)

````tsx
}

// --------------------------------------------------
// ENGINE SCORE HELPERS
// --------------------------------------------------

function winPercent(
    scoreCp: number,
    mate: number | null,
): number {
    if (mate !== null) {
        return mate > 0 ? 100 : 0;
    }

    const cp = Math.max(
        -1000,
        Math.min(1000, scoreCp),
    );

    return 100 / (1 + Math.exp(-0.00368208 * cp));
}

function getEvaluationLoss(
    bestScore: number,
    bestMate: number | null,
    playedScore: number,
    playedMate: number | null,
): number {
    const best = winPercent(bestScore, bestMate);
    const played = winPercent(playedScore, playedMate);

    return Number(
        (Math.max(0, best - played) / 100).toFixed(4),
    );
}

/**
 * Both values represent expected points lost.
 *
 * We use the larger value so that a small difference
 * caused by rounding does not hide a meaningful loss.
 */
function getEffectiveEvaluationLoss(
    evaluationLoss: number,
    expectedPointsLoss: number,
): number {
    const normalizedExpectedLoss = Math.max(
        0,
        Math.min(1, expectedPointsLoss),
    );

    return Math.max(
        evaluationLoss,
        normalizedExpectedLoss,
    );
}

// --------------------------------------------------
// UCI HELPERS
// --------------------------------------------------
````

### Classification severity and tactical-event weighting (original lines 282-353)

````tsx
function getClassificationSeverity(
    classification: string,
): number {
    switch (classification.toLowerCase()) {
        case "blunder":
            return 4;

        case "mistake":
            return 3;

        case "inaccuracy":
            return 2;

        default:
            return 1;
    }
}

// --------------------------------------------------
// TACTICAL RESPONSE SCORING
// --------------------------------------------------

/**
 * Measures how well the player handled a detected
 * tactical opportunity.
 *
 * This is not the same as general move accuracy.
 */
function scoreTacticalResponse(
    evaluationLoss: number,
): number {
    if (evaluationLoss <= 0.01) return 100;
    if (evaluationLoss <= 0.025) return 90;
    if (evaluationLoss <= 0.05) return 75;
    if (evaluationLoss <= 0.10) return 55;
    if (evaluationLoss <= 0.18) return 30;

    return 0;
}

function getEventWeight(
    evaluationLoss: number,
    mateOpportunity: boolean,
    classification: string,
): number {
    if (mateOpportunity) return 3;

    let weight = 1;

    if (evaluationLoss >= 0.15) {
        weight = 3;
    } else if (evaluationLoss >= 0.08) {
        weight = 2.5;
    } else if (evaluationLoss >= 0.04) {
        weight = 2;
    }

    // A serious classification increases the importance
    // of an already-detected tactical event.
    const severity = getClassificationSeverity(classification);

    if (severity === 4) {
        weight *= 1.2;
    }

    return Number(weight.toFixed(2));
}

// --------------------------------------------------
// EVENT DESCRIPTION
// --------------------------------------------------
````

### Complete tactical sample processing function (original lines 424-630)

````tsx
export function addTacticalPlaySample(
    accumulator: TacticalAccumulator,
    input: TacticalMoveInput,
): void {
    const {
        fen,
        ply,
        color,
        bestMoveUci,
        bestLineUci,
        playedMoveUci,
        bestScore,
        bestMate,
        playedScore,
        playedMate,
        classification,
        expectedPointsLoss,
        opponentMadeTacticalError = false,
    } = input;

    // ----------------------------------------------
    // COUNT VALID SAMPLED POSITIONS
    // ----------------------------------------------

    accumulator.sampledPositions++;
    accumulator.sampledPositionsByColor[color]++;

    // ----------------------------------------------
    // INSPECT BEST AND PLAYED MOVES
    // ----------------------------------------------

    const bestMoveFlags = inspectMove(
        fen,
        bestMoveUci,
    );

    const playedMoveFlags = inspectMove(
        fen,
        playedMoveUci,
    );

    if (!bestMoveFlags || !playedMoveFlags) {
        return;
    }

    // ----------------------------------------------
    // DETECT FORCING TACTICAL LINES
    // ----------------------------------------------

    const bestLineIsForcing = hasForcingContinuation(
        fen,
        bestLineUci,
    );

    const bestMoveIsForcing =
        bestMoveFlags.capture ||
        bestMoveFlags.check ||
        bestMoveFlags.promotion ||
        bestMoveFlags.checkmate;


    const isInCheck = isPositionInCheck(fen);

    const isDefensiveOpportunity = isInCheck;

    const isPunishmentOpportunity =
        opponentMadeTacticalError &&
        bestLineIsForcing;

    // A forcing continuation must exist for an
    // offensive opportunity. A routine capture alone
    // is not enough to create a tactical event.
    const isOffensiveOpportunity =
        !isDefensiveOpportunity &&
        !isPunishmentOpportunity &&
        bestLineIsForcing;

    if (
        !isDefensiveOpportunity &&
        !isPunishmentOpportunity &&
        !isOffensiveOpportunity
    ) {
        return;
    }

    // ----------------------------------------------
    // EVALUATION LOSS
    // ----------------------------------------------

    const rawEvaluationLoss = getEvaluationLoss(
        bestScore,
        bestMate,
        playedScore,
        playedMate,
    );

    const evaluationLoss = getEffectiveEvaluationLoss(
        rawEvaluationLoss,
        expectedPointsLoss,
    );

    const playedBestMove =
        bestMoveUci.toLowerCase() ===
        playedMoveUci.toLowerCase();

    // ----------------------------------------------
    // MEANINGFUL OPPORTUNITY CHECK
    // ----------------------------------------------

    const hasMeaningfulLoss =
        evaluationLoss >=
        TACTICAL_CONFIG.MIN_OPPORTUNITY_LOSS;

    const correctlyExecutedForcingMove =
        playedBestMove &&
        (bestMoveIsForcing || bestLineIsForcing);

    const isMeaningfulOpportunity =
        hasMeaningfulLoss ||
        correctlyExecutedForcingMove ||
        isDefensiveOpportunity ||
        isPunishmentOpportunity;

    if (!isMeaningfulOpportunity) {
        return;
    }

    // ----------------------------------------------
    // DEDUPLICATE
    // ----------------------------------------------

    const sequenceKey = getSequenceKey(
        color,
        ply,
        bestLineUci,
    );

    if (
        sequenceKey &&
        accumulator.seenSequences.has(sequenceKey)
    ) {
        return;
    }

    if (sequenceKey) {
        accumulator.seenSequences.add(sequenceKey);
    }

    // ----------------------------------------------
    // EVENT TYPE
    // ----------------------------------------------

    let type: TacticalEventType;

    if (isDefensiveOpportunity) {
        type = "defensive";
    } else if (isPunishmentOpportunity) {
        type = "punishment";
    } else if (playedBestMove) {
        type = "accuracy";
    } else {
        type = "offensive";
    }

    // ----------------------------------------------
    // SCORE AND IMPORTANCE
    // ----------------------------------------------

    const score = scoreTacticalResponse(
        evaluationLoss,
    );

    const weight = getEventWeight(
        evaluationLoss,
        isMateOpportunity(bestMate),
        classification,
    );

    // ----------------------------------------------
    // SAVE EVENT
    // ----------------------------------------------

    accumulator.events.push({
        ply,
        color,
        type,
        score,
        weight,

        bestMoveUci,
        playedMoveUci,

        evaluationLoss,

        description: getEventDescription(
            type,
            score,
            evaluationLoss,
        ),
    });
}

// --------------------------------------------------
// CATEGORY SCORE
// --------------------------------------------------

function calculateCategoryScore(
````

## src/backend/ai/validation/moveExplanation-validation.ts

````ts

import { z } from "zod";

// --------------------------------------------------
// CLASSIFICATION
// --------------------------------------------------

export const moveClassificationSchema = z.enum([
  "brilliant",
  "great",
  "best",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
]);

// --------------------------------------------------
// ENGINE LINE
// --------------------------------------------------

const engineLineSchema = z.object({
  multipv: z.number().int().min(1).max(20),
  move: z.string(),
  pv: z.string(),
  evaluation: z.number(),
  mate: z.number().nullable(),
});

// --------------------------------------------------
// AI COACH REQUEST
// --------------------------------------------------

export const explainMoveRequestSchema = z.object({
  position: z.object({
    fenBefore: z.string().min(10).max(100),
    fenAfter: z.string().min(10).max(100),
  }),

  playedMove: z.object({
    san: z.string().min(1).max(20),
    uci: z.string().min(4).max(5),
    color: z.enum(["white", "black"]),
  }),

  engineAfter: z.object({
    positionEvaluation: z.number(),
    possibleMate: z.number().nullable(),
    depth: z.number().int().min(0).max(100),
    bestLine: z.string(),
    topMoves: z.array(engineLineSchema).max(10),
  }),

  classification: moveClassificationSchema,

  previousMoves: z.array(z.string()).max(20).default([]),
});

// --------------------------------------------------
// AI COACH RESPONSE
// --------------------------------------------------

export const moveExplanationSchema = z.object({
  verdict: z.string(),

  points: z.array(
    z.object({
      title: z.string(),
      explanation: z.string(),
      category: z.enum([
        "development",
        "center",
        "king-safety",
        "tactics",
        "piece-activity",
        "pawn-structure",
        "long-term-plan",
        "defense",
        "other",
      ]),
    }),
  ).length(3),

  longTermImpact: z.string(),
  opponentResponse: z.string(),
  takeaway: z.string(),
});

// --------------------------------------------------
// AVATAR RESPONSE
// --------------------------------------------------

export const avatarEmotionSchema = z.enum([
  "excited",
  "impressed",
  "happy",
  "calm",
  "concerned",
  "disappointed",
  "shocked",
]);

export const moveAvatarSchema = z.object({
  commentary: z.string().min(1),
  emotion: avatarEmotionSchema,
});

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type ExplainMoveRequest = z.infer<
  typeof explainMoveRequestSchema
>;

export type MoveExplanation = z.infer<
  typeof moveExplanationSchema
>;

export type MoveAvatar = z.infer<
  typeof moveAvatarSchema
>;

// The backend returns the AI Coach explanation
// together with the Avatar reaction.
export type MoveExplanationResult = MoveExplanation & {
  avatar: MoveAvatar;
};
````

## src/backend/ai/requestMoveExplanation.ts

````ts

import { Chess } from "chess.js";
import type { VariationNode } from "@/app/hooks/chess/useChessGame";
import type { EngineAnalysisState } from "@/types/engine";

import type { Classification } from "@/app/hooks/chess/useMoveClassification";

import type {
  MoveExplanationResult,
} from "@/backend/ai/validation/moveExplanation-validation";

interface RequestMoveExplanationParams {
  node: VariationNode;
  parentNode: VariationNode;
  analysis: EngineAnalysisState;
  classification: Classification;
}

export default async function requestMoveExplanation({
  node,
  parentNode,
  analysis,
  classification,
}: RequestMoveExplanationParams): Promise<MoveExplanationResult> {
  if (!node.move) {
    throw new Error("No move is selected.");
  }

  if (analysis.fen !== node.fen) {
    throw new Error("Waiting for Stockfish analysis...");
  }

  let isTerminal = false;
  try {
    isTerminal = new Chess(node.fen).isGameOver();
  } catch {
    isTerminal = false;
  }

  const hasMate =
    Boolean(analysis.possibleMate) ||
    analysis.topMoves.some((line) => line.mate !== null);

  if (
    !isTerminal &&
    !hasMate &&
    (analysis.depth < 10 ||
      !analysis.topMoves.some((line) => line.multipv === 1))
  ) {
    throw new Error("Stockfish analysis is not ready yet.");
  }

  const move = node.move;

  const payload = {
    position: {
      fenBefore: parentNode.fen,
      fenAfter: node.fen,
    },

    playedMove: {
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion ?? ""}`,
      color:
        move.color === "w"
          ? ("white" as const)
          : ("black" as const),
    },

    engineAfter: {
      positionEvaluation: analysis.positionEvaluation,
      possibleMate: analysis.possibleMate
        ? Number(analysis.possibleMate)
        : null,
      depth: analysis.depth,
      bestLine: analysis.bestLine,
      topMoves: analysis.topMoves.slice(0, 3),
    },

    classification,
    previousMoves: [],
  };

  const response = await fetch("/api/games/explain-move", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Unable to explain this move.",
    );
  }

  return result.explanation as MoveExplanationResult;
}
````

## src/app/components/ai/AIAvatar.tsx

### Classification labels and avatar images (original lines 99-115)

````tsx
const CLASSIFICATION_LABELS: Record<Classification, string> = {
  brilliant: "Brilliant move!",
  great: "Great move!",
  best: "Best move!",
  good: "Good move",
  book: "Book move",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

const AVATAR_IMAGES: Record<Classification, string> = {
  brilliant: "/images/avatar/great.png",
  great: "/images/avatar/great.png",
  best: "/images/avatar/best.png",
  good: "/images/avatar/good.png",
  book: "/images/avatar/good.png",
````

### Null-classification label/image fallbacks (original lines 150-166)

````tsx
    mode: "drag" | "resize-se" | "resize-e" | "resize-s";
    startX: number;
    startY: number;
    startRect: FloatingRect;
  } | null>(null);

  const emotion = commentary?.emotion ?? "calm";

  const label = classification
    ? CLASSIFICATION_LABELS[classification]
    : "ChessBuddy";

  const avatarImage = classification
    ? AVATAR_IMAGES[classification]
    : AVATAR_IMAGES.good;

  const cancelSpeech = useCallback(() => {
````

### Avatar image alt-label fallback (original lines 425-431)

````tsx
            <span className="animate-pulse text-3xl">♟</span>
          ) : (
            <Image
              src={avatarImage}
              alt={`ChessBuddy expression: ${classification ?? "good"}`}
              width={80}
              height={80}
````

## src/app/components/chess/ChessBoard.tsx

### Board accuracy labels, types, and complete style map (original lines 1-150)

````tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Chess, type Square } from "chess.js";
import {
  Chessboard,
  defaultPieces,
  type PieceDropHandlerArgs,
} from "react-chessboard";
import {
  Crown,
  TrendingUp,
  AlertTriangle,
  BookOpen,
  X,
} from "lucide-react";

export type MoveAccuracy =
  | "Wrong"
  | "Blunder"
  | "Mistake"
  | "Inaccuracy"
  | "Good"
  | "Book"
  | "Best"
  | "Great"
  | "Brilliant";

export type PromotionPiece = "q" | "r" | "b" | "n";

interface PendingPromotion {
  from: Square;
  to: Square;
  color: "w" | "b";
  position: string;
}

const PROMOTION_PIECES: {
  piece: PromotionPiece;
  code: "Q" | "R" | "B" | "N";
  label: string;
}[] = [
    { piece: "q", code: "Q", label: "Queen" },
    { piece: "r", code: "R", label: "Rook" },
    { piece: "b", code: "B", label: "Bishop" },
    { piece: "n", code: "N", label: "Knight" },
  ];

interface ChessBoardProps {
  position?: string;
  bestMove?: string;
  moveAccuracy?: MoveAccuracy;
  lastMove?: { from: string; to: string } | null;
  hintSquares?: { from?: string; to?: string } | null;
  boardOrientation?: "white" | "black";
  isDraggable?: boolean;
  onPieceDrop?: (
    sourceSquare: string,
    targetSquare: string,
    promotion?: PromotionPiece,
  ) => boolean;
  showAccuracy?: boolean;
  className?: string;
}

const INITIAL_POSITION =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const ACCURACY_STYLES: Record<
  MoveAccuracy,
  { color: string; background: string; symbol: ReactNode }
> = {
  Brilliant: {
    color: "#38D9C5",
    background: "rgba(56, 217, 197, 0.20)",
    symbol: "!!",
  },
  Great: {
    color: "#62A6D9",
    background: "rgba(98, 166, 217, 0.20)",
    symbol: "!",
  },
  Best: {
    color: "#80B83D",
    background: "rgba(128, 184, 61, 0.20)",
    symbol: (
      <Crown
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Book: {
    color: "#D5A052",
    background: "rgba(213, 160, 82, 0.22)",
    symbol: (
      <BookOpen
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Good: {
    color: "#A4C77B",
    background: "rgba(164, 199, 123, 0.20)",
    symbol: (
      <TrendingUp
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Inaccuracy: {
    color: "#E9B84C",
    background: "rgba(233, 184, 76, 0.22)",
    symbol: "?!",
  },
  Mistake: {
    color: "#E79538",
    background: "rgba(231, 149, 56, 0.22)",
    symbol: (
      <AlertTriangle
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  Blunder: {
    color: "#D9534F",
    background: "rgba(217, 83, 79, 0.22)",
    symbol: "??",
  },
  Wrong: {
    color: "#EF4444",
    background: "rgba(239, 68, 68, 0.22)",
    symbol: (
      <X
        className="size-[62%] shrink-0"
        strokeWidth={3}
        aria-hidden="true"
      />
    ),
  },
};
````

## src/app/components/opening/OpeningStatsAndMistakesPanel.tsx

### Opening class-to-board labels and badge map (original lines 44-64)

````tsx
const CLASSIFICATION_MAP: Record<Classification, MoveAccuracy> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

const CLASSIFICATION_BADGE: Record<Classification, string> = {
  brilliant: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
  great: "border-blue/40 bg-blue/10 text-blue",
  best: "border-green/40 bg-green/10 text-green",
  book: "border-gold/40 bg-gold/10 text-gold",
  good: "border-green/30 bg-green/5 text-green",
  inaccuracy: "border-gold/45 bg-gold/15 text-gold",
  mistake: "border-orange-400/45 bg-orange-400/15 text-orange-300",
  blunder: "border-red-400/45 bg-red-400/15 text-red-300",
};
````

### Common-mistake filtering fallback threshold (original lines 100-115)

````tsx
    return map;
  }, [isScanCurrent, mistakeAnalysis.results]);

  const commonMistakes = useMemo(
    () =>
      isScanCurrent
        ? mistakeAnalysis.results.filter(
            (m) =>
              m.classification === "inaccuracy" ||
              m.classification === "mistake" ||
              m.classification === "blunder" ||
              m.evalLoss >= 0.6,
          )
        : [],
    [isScanCurrent, mistakeAnalysis.results],
  );
````

## src/app/components/review/DetailedGameReport.tsx

### Detailed report classification ordering and complete palette (original lines 86-170)

````tsx
const CLASSIFICATION_ORDER: MoveClassification[] = [
  "brilliant",
  "great",
  "best",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
];

const CLASSIFICATION_COLORS: Record<
  MoveClassification,
  {
    color: string;
    background: string;
    symbol: ReactNode;
  }
> = {
  brilliant: {
    color: "#38D9C5",
    background: "rgba(56, 217, 197, 0.20)",
    symbol: "!!",
  },
  great: {
    color: "#62A6D9",
    background: "rgba(98, 166, 217, 0.20)",
    symbol: "!",
  },
  best: {
    color: "#80B83D",
    background: "rgba(128, 184, 61, 0.20)",
    symbol: (
      <Crown
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  book: {
    color: "#D5A052",
    background: "rgba(213, 160, 82, 0.22)",
    symbol: (
      <BookOpen
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  good: {
    color: "#A4C77B",
    background: "rgba(164, 199, 123, 0.20)",
    symbol: (
      <TrendingUp
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  inaccuracy: {
    color: "#E9B84C",
    background: "rgba(233, 184, 76, 0.22)",
    symbol: "?!",
  },
  mistake: {
    color: "#E79538",
    background: "rgba(231, 149, 56, 0.22)",
    symbol: (
      <AlertTriangle
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  blunder: {
    color: "#D9534F",
    background: "rgba(217, 83, 79, 0.22)",
    symbol: "??",
  },
};
````

### Detailed report label formatting (original lines 204-209)

````tsx
function formatClassification(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatEvaluation(cp: number) {
  if (!Number.isFinite(cp)) return "—";
````

### Move review normalization and numeric fallbacks (original lines 391-410)

````tsx
function normalizeMoves(moves: unknown): GameReviewMove[] {
  if (!Array.isArray(moves)) return [];

  return moves.map((move) => ({
    ...move,
    bestLineUci: Array.isArray(move?.bestLineUci)
      ? move.bestLineUci
      : [],
    expectedPointsLoss: Number.isFinite(
      move?.expectedPointsLoss,
    )
      ? move.expectedPointsLoss
      : 0,
    evaluationBeforeWhiteCp: Number.isFinite(
      move?.evaluationBeforeWhiteCp,
    )
      ? move.evaluationBeforeWhiteCp
      : 0,
    evaluationAfterWhiteCp: Number.isFinite(
      move?.evaluationAfterWhiteCp,
````

### Detailed report normalization (original lines 475-500)

````tsx
function normalizeReview(
  review: Pick<
    DetailedReview,
    "_id" | "gameId" | "engineVersion" | "status"
  > &
    Partial<DetailedReview>,
): DetailedReview {
  return {
    ...review,
    white: normalizePlayerReview(review.white),
    black: normalizePlayerReview(review.black),
    moves: normalizeMoves(review.moves),
    pawnStructures: normalizePawnStructures(
      review.pawnStructures,
    ),
    criticalMoments: normalizeCriticalMoments(
      review.criticalMoments,
    ),
    aiReport: normalizeAIReport(review.aiReport),
    analyzedPositions: getSafeCount(
      review.analyzedPositions,
    ),
    totalPositions: getSafeCount(review.totalPositions),
    analysisVersion: getSafeCount(review.analysisVersion),
    depth: getSafeCount(review.depth),
    multiPV: getSafeCount(review.multiPV),
````

### Classification badge component (original lines 675-695)

````tsx
function ClassificationBadge({
  classification,
}: {
  classification: MoveClassification;
}) {
  const config = CLASSIFICATION_COLORS[classification];

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-bold uppercase tracking-wide"
      style={{
        color: config.color,
        backgroundColor: config.background,
        borderColor: config.color,
      }}
    >
      <span>{config.symbol}</span>
      <span>{classification}</span>
    </span>
  );
}
````

## src/app/components/review/EvaluationGraph.tsx

````tsx
"use client";

import { useId, useState } from "react";
import type {
    GameReviewMove,
    MoveClassification,
} from "@/types/game-review";

export type EvaluationGraphMove = Pick<
    GameReviewMove,
    | "nodeId"
    | "ply"
    | "classification"
    | "evaluationBeforeWhiteCp"
    | "evaluationAfterWhiteCp"
>;

interface EvaluationGraphProps {
    moves: EvaluationGraphMove[];
    currentNodeId: string;
    onSelectMove: (nodeId: string, ply: number) => void;
}

export const REVIEW_CLASSIFICATION_COLORS: Record<
    MoveClassification,
    { color: string; tint: string }
> = {
    brilliant: { color: "#38D9C5", tint: "rgba(56, 217, 197, 0.20)" },
    great: { color: "#62A6D9", tint: "rgba(98, 166, 217, 0.20)" },
    best: { color: "#80B83D", tint: "rgba(128, 184, 61, 0.20)" },
    book: { color: "#D5A052", tint: "rgba(213, 160, 82, 0.22)" },
    good: { color: "#A4C77B", tint: "rgba(164, 199, 123, 0.20)" },
    inaccuracy: { color: "#E9B84C", tint: "rgba(233, 184, 76, 0.22)" },
    mistake: { color: "#E79538", tint: "rgba(231, 149, 56, 0.22)" },
    blunder: { color: "#D9534F", tint: "rgba(217, 83, 79, 0.22)" },
};

const LEGEND_ORDER: MoveClassification[] = [
    "brilliant",
    "great",
    "best",
    "book",
    "inaccuracy",
    "mistake",
    "blunder",
];

// Compact 2:1 aspect ratio so the chart fills the card generously inside the narrow sidebar.
const WIDTH = 520;
const HEIGHT = 260;
const PLOT_LEFT = 26;
const PLOT_RIGHT = WIDTH - 6;
const PADDING_Y = 12;
const CENTER_Y = HEIGHT / 2;
const MAX_EVALUATION = 1000;

function formatEvalPawns(cp: number): string {
    const pawns = cp / 100;
    return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

function formatMoveLabel(ply: number): string {
    const moveNumber = Math.ceil(ply / 2);
    const isWhite = ply % 2 === 1;
    return isWhite ? `${moveNumber}. W` : `${moveNumber}... B`;
}

export default function EvaluationGraph({
    moves,
    currentNodeId,
    onSelectMove,
}: EvaluationGraphProps) {
    const svgIdPrefix = useId().replace(/:/g, "");
    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

    if (moves.length === 0) {
        return (
            <div className="rounded-xl border border-border/80 bg-background/75 p-4 text-center">
                <p className="text-xs text-muted">
                    No move evaluations available.
                </p>
            </div>
        );
    }

    const plotWidth = PLOT_RIGHT - PLOT_LEFT;
    const usableHalfHeight = CENTER_Y - PADDING_Y;

    // Top half is Black, bottom half is White:
    // White advantage (> 0) pushes upward as a white peak into Black's top area.
    // Black advantage (< 0) pushes downward as a black peak into White's bottom area.
    const points = moves.map((move, index) => {
        const x =
            moves.length === 1
                ? PLOT_LEFT + plotWidth / 2
                : PLOT_LEFT + (index / (moves.length - 1)) * plotWidth;

        const clampedEval = Math.max(
            -MAX_EVALUATION,
            Math.min(MAX_EVALUATION, move.evaluationAfterWhiteCp)
        );

        const y = CENTER_Y - (clampedEval / MAX_EVALUATION) * usableHalfHeight;

        return {
            x,
            y,
            move,
        };
    });

    const linePoints = points
        .map((point) => `${point.x},${point.y}`)
        .join(" ");

    const bottomWhitePolygonPoints = [
        `0,${HEIGHT}`,
        `0,${CENTER_Y}`,
        `${PLOT_LEFT},${points[0].y}`,
        ...points.map((point) => `${point.x},${point.y}`),
        `${WIDTH},${points[points.length - 1].y}`,
        `${WIDTH},${HEIGHT}`,
    ].join(" ");

    const activePoint =
        points.find((point) => point.move.nodeId === hoveredNodeId) ??
        points.find((point) => point.move.nodeId === currentNodeId) ??
        null;

    const whiteBottomGradId = `${svgIdPrefix}-white-bottom`;
    const ref500Offset = (500 / MAX_EVALUATION) * usableHalfHeight;

    return (
        <section className="space-y-2 rounded-xl border border-border/80 bg-surface-elevated/35 p-2.5">
            {/* Compact header */}
            <div className="flex items-center justify-between gap-2 px-0.5">
                <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                    Evaluation Graph
                </h4>

                {activePoint ? (
                    <div
                        className="flex items-center gap-1.5 rounded-full border bg-background/85 px-2 py-0.5"
                        style={{
                            borderColor:
                                REVIEW_CLASSIFICATION_COLORS[
                                    activePoint.move.classification
                                ].tint,
                        }}
                    >
                        <span
                            className="size-2 shrink-0 rounded-full"
                            style={{
                                backgroundColor:
                                    REVIEW_CLASSIFICATION_COLORS[
                                        activePoint.move.classification
                                    ].color,
                            }}
                        />
                        <span className="font-mono text-[10px] font-medium text-muted">
                            {formatMoveLabel(activePoint.move.ply)}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-foreground tabular-nums">
                            {formatEvalPawns(
                                activePoint.move.evaluationAfterWhiteCp
                            )}
                        </span>
                        <span
                            className="text-[10px] font-semibold capitalize"
                            style={{
                                color: REVIEW_CLASSIFICATION_COLORS[
                                    activePoint.move.classification
                                ].color,
                            }}
                        >
                            {activePoint.move.classification}
                        </span>
                    </div>
                ) : (
                    <span className="text-[10px] font-medium text-muted">
                        White ↑ · Black ↓
                    </span>
                )}
            </div>

            {/* Top-black / bottom-white split chart canvas */}
            <div className="overflow-hidden rounded-lg border border-border/80 bg-[#12131a] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                <svg
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    className="block h-auto w-full select-none"
                    role="group"
                    aria-label="Game evaluation graph. Select a move dot to jump to that position."
                    onMouseLeave={() => setHoveredNodeId(null)}
                >
                    <defs>
                        <linearGradient
                            id={whiteBottomGradId}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                        >
                            <stop offset="0%" stopColor="#e4e4e7" />
                            <stop offset="100%" stopColor="#f8fafc" />
                        </linearGradient>
                    </defs>

                    {/* Bottom half: White region extending upward on White advantage */}
                    <polygon
                        points={bottomWhitePolygonPoints}
                        fill={`url(#${whiteBottomGradId})`}
                    />

                    {/* Subtle scale reference lines (+5 in top black half, 0 center, -5 in bottom white half) */}
                    <line
                        x1={PLOT_LEFT}
                        y1={CENTER_Y - ref500Offset}
                        x2={WIDTH}
                        y2={CENTER_Y - ref500Offset}
                        stroke="#ffffff"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                        strokeOpacity="0.14"
                    />
                    <line
                        x1={0}
                        y1={CENTER_Y}
                        x2={WIDTH}
                        y2={CENTER_Y}
                        stroke="#71717a"
                        strokeWidth="1.1"
                        strokeOpacity="0.45"
                    />
                    <line
                        x1={PLOT_LEFT}
                        y1={CENTER_Y + ref500Offset}
                        x2={WIDTH}
                        y2={CENTER_Y + ref500Offset}
                        stroke="#18181b"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                        strokeOpacity="0.14"
                    />

                    {/* Axis labels */}
                    <text
                        x={4}
                        y={CENTER_Y - ref500Offset + 3.5}
                        fill="#a1a1aa"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="600"
                    >
                        +5
                    </text>
                    <text
                        x={9}
                        y={CENTER_Y + 3.5}
                        fill="#71717a"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="600"
                    >
                        0
                    </text>
                    <text
                        x={4}
                        y={CENTER_Y + ref500Offset + 3.5}
                        fill="#52525b"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="600"
                    >
                        -5
                    </text>

                    {/* Boundary stroke between White and Black areas */}
                    {points.length > 1 && (
                        <polyline
                            points={linePoints}
                            fill="none"
                            stroke="#71717a"
                            strokeWidth="1.75"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />
                    )}

                    {/* Interactive vertical bands across every move so clicking near any move jumps smoothly */}
                    {points.map((point, index) => {
                        const prevX =
                            index === 0
                                ? PLOT_LEFT
                                : (points[index - 1].x + point.x) / 2;
                        const nextX =
                            index === points.length - 1
                                ? WIDTH
                                : (point.x + points[index + 1].x) / 2;

                        return (
                            <rect
                                key={`band-${point.move.nodeId}-${point.move.ply}`}
                                x={prevX}
                                y={0}
                                width={Math.max(4, nextX - prevX)}
                                height={HEIGHT}
                                fill="transparent"
                                className="cursor-pointer"
                                onMouseEnter={() =>
                                    setHoveredNodeId(point.move.nodeId)
                                }
                                onClick={() =>
                                    onSelectMove(
                                        point.move.nodeId,
                                        point.move.ply
                                    )
                                }
                            />
                        );
                    })}

                    {/* Hovered crosshair guide */}
                    {points.map(({ x, move }) =>
                        hoveredNodeId === move.nodeId &&
                            currentNodeId !== move.nodeId ? (
                            <line
                                key={`hover-${move.nodeId}-${move.ply}`}
                                x1={x}
                                y1={PADDING_Y - 4}
                                x2={x}
                                y2={HEIGHT - PADDING_Y + 4}
                                stroke="#eab308"
                                strokeWidth="1.6"
                                strokeDasharray="3 3"
                                strokeOpacity="0.7"
                                pointerEvents="none"
                            />
                        ) : null
                    )}

                    {/* Current active position indicator */}
                    {points.map(({ x, move }) =>
                        move.nodeId === currentNodeId ? (
                            <g
                                key={`selected-${move.nodeId}-${move.ply}`}
                                pointerEvents="none"
                            >
                                <line
                                    x1={x}
                                    y1={6}
                                    x2={x}
                                    y2={HEIGHT - 6}
                                    stroke="#eab308"
                                    strokeWidth="2.4"
                                    strokeOpacity="0.95"
                                />
                                <circle
                                    cx={x}
                                    cy={6}
                                    r="3.2"
                                    fill="#eab308"
                                />
                            </g>
                        ) : null
                    )}

                    {/* Move classification dots */}
                    {points.map(({ x, y, move }) => {
                        const selected = move.nodeId === currentNodeId;
                        const hovered = move.nodeId === hoveredNodeId;
                        const isRoutineGood = move.classification === "good";

                        if (isRoutineGood && !selected && !hovered) {
                            return null;
                        }

                        const palette =
                            REVIEW_CLASSIFICATION_COLORS[move.classification];

                        return (
                            <g
                                key={`dot-${move.nodeId}-${move.ply}`}
                                role="button"
                                tabIndex={0}
                                aria-label={`Move ${move.ply}, ${move.classification}, evaluation ${formatEvalPawns(move.evaluationAfterWhiteCp)} pawns`}
                                onMouseEnter={() =>
                                    setHoveredNodeId(move.nodeId)
                                }
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onSelectMove(move.nodeId, move.ply);
                                }}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        onSelectMove(move.nodeId, move.ply);
                                    }
                                }}
                                className="cursor-pointer focus:outline-none"
                            >
                                <circle
                                    cx={x}
                                    cy={y}
                                    r="14"
                                    fill="transparent"
                                />

                                <circle
                                    cx={x}
                                    cy={y}
                                    r={selected || hovered ? 10 : 8}
                                    fill={palette.tint}
                                />

                                <circle
                                    cx={x}
                                    cy={y}
                                    r={selected ? 6.2 : hovered ? 5.6 : 4.6}
                                    fill={palette.color}
                                    stroke={selected ? "#facc15" : "#12131a"}
                                    strokeWidth={selected ? "2" : "1.4"}
                                >
                                    <title>
                                        {`${formatMoveLabel(move.ply)}: ${move.classification} (${formatEvalPawns(move.evaluationAfterWhiteCp)})`}
                                    </title>
                                </circle>
                            </g>
                        );
                    })}
                </svg>
            </div>

            {/* Compact legend row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-0.5 pt-0.5">
                {LEGEND_ORDER.map((classification) => {
                    const palette =
                        REVIEW_CLASSIFICATION_COLORS[classification];

                    return (
                        <div
                            key={classification}
                            className="flex items-center gap-1"
                        >
                            <span
                                className="size-2 shrink-0 rounded-full"
                                style={{
                                    backgroundColor: palette.color,
                                }}
                            />
                            <span className="text-[10px] font-medium capitalize text-muted">
                                {classification}
                            </span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
````

