"use client";

import { checkAccess, refreshAccess } from "@/app/AccessSession";
import { useCallback, useEffect, useMemo, useState } from "react";

import { mapLimited, reviewPositions } from "./reviewPool";
import { verifyPuzzles } from "./verifyPuzzles";
import { missedPuzzleNodes } from "@/backend/lib/game-review/reportAccess";

import { api } from "@/app/apiClient";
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
} from "@/backend/lib/game-review/analysis/tactical-play/tacticalPlayAnalysis";

import { analyzeGameSpaceControl } from "@/backend/lib/game-review/analysis/space-control/spaceControlAnalysis";
import { analyzeGameDevelopment } from "@/backend/lib/game-review/analysis/developmentAnalysis";
import { detectGamePhase } from "@/backend/lib/game-review/analysis/gamePhaseAnalysis";

import { createPawnStructureSnapshot } from "@/backend/lib/game-review/analysis/pawnStructureAnalysis";

import { createGameAnalysisBreakdown } from "@/backend/lib/game-review/analysis/gameAnalysisBreakdown";

import { createCriticalMoment } from "@/backend/lib/game-review/criticalMoments/criticalMomentAnalysis";

import { buildCriticalMomentExplanationRequest } from "@/backend/lib/game-review/criticalMoments/criticalMomentExplanation";

import {
  getLineScore,
  findPlayedCandidate,
} from "@/backend/lib/game-review/engine/engineHelpers";

import {
  winPercent,
  calculateMoveAccuracy,
  calculateGameAccuracy,
  calculatePhaseAccuracy,
} from "@/backend/lib/game-review/engine/accuracy";

import { classifyMoveDetailed } from "@/app/hooks/chess/useMoveClassification";

import type {
  GameReviewMove,
  CriticalMoment,
  MoveClassification,
  SaveGameReviewInput,
  ReviewSide,
} from "@/types/game-review";

import type { ExplainMoveRequest } from "@/backend/ai/validation/moveExplanation-validation";

import type {
  ReviewJob,
  ReviewJobExecutionContext,
} from "@/backend/lib/game-review/reviewManager";
import { createMainlineSignature } from "@/backend/lib/game-review/mainlineSignature";
import type { VariationNode } from "@/types/chess/game";

import {
  getMainline,
  type MainlineData,
} from "@/backend/lib/games/getMainline";

import { identifyOpeningAtPosition } from "@/backend/lib/openings/identifyOpening";

import type {
  MoveAccuracyRecord,
  PhaseAccuracyInput,
} from "@/backend/lib/game-review/types";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

import {
  ENGINE_VERSION,
  ADVANCED_LOCK_MESSAGE,
  ADVANCED_REVIEW_DEPTH,
  ANALYSIS_VERSION,
  type ReviewDepth,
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
  phase: "idle" | "analyzing" | "saving" | "completed";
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
  queuePosition: number;
  error: string | null;
  job: ReviewJob | undefined;
  startAnalysis: (depth: ReviewDepth, side: ReviewSide) => Promise<void>;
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

export async function executeGameReview(
  gameId: string,
  mainline: MainlineData,
  mainlineSignature: string,
  context: ReviewJobExecutionContext,
  playerColor: ReviewSide,
): Promise<void> {
  const { depth, signal, onProgress } = context;

  const throwIfCancelled = () => {
    if (signal.aborted) {
      throw new DOMException("Review cancelled.", "AbortError");
    }
  };

  throwIfCancelled();

  const access = await checkAccess();
  if (depth === ADVANCED_REVIEW_DEPTH) {
    if (!access) throw new Error("Unable to verify Advanced Review access. Please try again.");
    if (access.limited) throw new Error(ADVANCED_LOCK_MESSAGE);
  }
  if (access?.remaining?.reviews === 0) {
    throw new Error("Game review limit reached. Your limit resets at 8 PM.");
  }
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

  const positions = await reviewPositions(
    [
      { fen: mainline.startingFen },
      ...mainline.moves.map((move) => ({ fen: move.afterFen, uci: move.uci })),
    ],
    depth,
    signal,
    (completed) => {
      const currentMove = completed - 1;
      onProgress({
        currentMove,
        totalMoves,
        percent: Math.round((90 * completed) / (totalMoves + 1)),
        currentNodeId: mainline.moves[currentMove - 1]?.nodeId ?? null,
        phase: "analyzing",
      });
    },
  );
  let beforePosition = positions[0];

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

  const tacticalPlayAccumulator = createTacticalPlayAccumulator();
  let opponentMadeTacticalError = false;

  // ------------------------------------------
  // INITIAL POSITION WIN PERCENTAGE
  // ------------------------------------------

  const startingTurn = new Chess(mainline.startingFen).turn();

  const initialWinPercent = winPercent(
    beforePosition.best.score,
    beforePosition.best.mate,
  );

  positionWinPercentsWhite.push(
    startingTurn === "w" ? initialWinPercent : 100 - initialWinPercent,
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
    createPawnStructureSnapshot("root", 0, mainline.startingFen),
  );

  // ------------------------------------------
  // ANALYZE EACH MAINLINE MOVE
  // ------------------------------------------

  for (let index = 0; index < totalMoves; index++) {
    throwIfCancelled();

    const move = mainline.moves[index];

    const afterPosition = positions[index + 1];

    // --------------------------------------
    // GAME-WIDE PIECE ACTIVITY
    // --------------------------------------

    addPieceActivitySample(whitePieceActivityAccumulator, move.afterFen, "w");

    addPieceActivitySample(blackPieceActivityAccumulator, move.afterFen, "b");

    const beforeBest = beforePosition.best;

    const afterScore = getLineScore({
      positionEvaluation: String(afterPosition.best.score),
      possibleMate:
        afterPosition.best.mate === null
          ? undefined
          : String(afterPosition.best.mate),
    });

    // Convert after-position score to the
    // original mover's perspective.
    const afterEvaluation = -afterScore.score;

    const afterMate = afterScore.mate === null ? null : -afterScore.mate;

    const beforeEvaluation = beforeBest.score;

    const candidates = [...beforePosition.candidates];

    // --------------------------------------
    // FIND PLAYED MOVE
    // --------------------------------------

    let playedCandidate = findPlayedCandidate(candidates, move.uci);

    if (!playedCandidate) {
      playedCandidate = {
        fromAfterPosition: true,
        uci: move.uci,
        score: afterEvaluation,
        mate: afterMate,
        pv: [move.uci, ...afterPosition.best.pv],
      };

      candidates.push(playedCandidate);
    }

    // --------------------------------------
    // GAME PHASE
    // --------------------------------------

    // Retreats and promotions cannot restart an earlier phase.
    const detectedPhase = detectGamePhase(move.beforeFen, move.ply);
    const previousPhase = accuracyRecords.at(-1)?.phase;
    const phase =
      previousPhase === "endgame"
        ? "endgame"
        : previousPhase === "middlegame" && detectedPhase === "opening"
          ? "middlegame"
          : detectedPhase;

    // --------------------------------------
    // BOOK MOVE DETECTION
    // --------------------------------------

    const opening = identifyOpeningAtPosition(move.afterFen);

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
    });

    if (!result) {
      throw new Error(`Could not classify move at ply ${move.ply}.`);
    }

    // --------------------------------------
    // MOVE ACCURACY
    // --------------------------------------

    const bestScore = beforePosition.best.score;
    const bestMate = beforePosition.best.mate;

    // The pool returns no candidates for a terminal position. Its exact
    // result takes precedence over the move's finite-depth MultiPV score.
    const terminal = afterPosition.candidates.length === 0;
    const playedScore = terminal ? afterEvaluation : playedCandidate.score;
    const playedMate = terminal ? afterMate : playedCandidate.mate;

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
      move.move.color === "w" ? 100 - afterWinPercent : afterWinPercent,
    );

    const bestWinPercent = winPercent(bestScore, bestMate);

    const playedWinPercent = winPercent(playedScore, playedMate);

    const expectedPointsLoss = Number(
      (Math.max(0, bestWinPercent - playedWinPercent) / 100).toFixed(4),
    );

    // --------------------------------------
    // TACTICAL PLAY ANALYSIS
    // --------------------------------------

    const previousMove = mainline.moves[index - 1]?.move;
    addTacticalPlaySample(tacticalPlayAccumulator, {
      previousCapture: previousMove?.captured ? previousMove.to : undefined,
      nodeId: move.nodeId,
      fen: move.beforeFen,
      ply: move.ply,
      color: move.move.color,

      bestMoveUci: beforeBest.uci,
      bestLineUci: beforeBest.pv,

      playedMoveUci: move.uci,
      playedLineUci: terminal ? [move.uci] : playedCandidate.pv,

      bestScore,
      bestMate,

      playedScore,
      playedMate,

      opponentMadeTacticalError,
    });
    opponentMadeTacticalError =
      result.classification === "mistake" || result.classification === "blunder";

    // --------------------------------------
    // WHITE PERSPECTIVE EVALUATIONS
    // --------------------------------------

    const evaluationBeforeWhiteCp =
      move.move.color === "w" ? beforeBest.score : -beforeBest.score;

    const evaluationAfterWhiteCp =
      move.move.color === "w"
        ? -afterPosition.best.score
        : afterPosition.best.score;

    // --------------------------------------
    // SAVE REVIEWED MOVE
    // --------------------------------------

    // Only compare the original MultiPV lines, not the added played move.
    const alternative = beforePosition.candidates.find((line) => line.uci !== beforeBest.uci);
    reviewedMoves.push({
      alternativeLoss: alternative
        ? Math.max(0, bestWinPercent - winPercent(alternative.score, alternative.mate)) / 100
        : undefined,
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
      const explanationRequest = buildCriticalMomentExplanationRequest({
        depth,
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
        createPawnStructureSnapshot(move.nodeId, move.ply, move.afterFen),
      );
    }

    beforePosition = afterPosition;
  }

  throwIfCancelled();

  // ------------------------------------------
  // SELECT CRITICAL MOMENTS
  // ------------------------------------------

  const selectedCriticalMomentCandidates = [...pendingCriticalMoments]
    .sort((a, b) => {
      const severity = (classification: MoveClassification | undefined) => {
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
        severity(b.moment.classification) - severity(a.moment.classification)
      );
    })
    .slice(0, MAX_CRITICAL_MOMENTS)
    .sort((a, b) => a.moment.ply - b.moment.ply);

  // ------------------------------------------
  // AI COACH EXPLANATIONS
  // ------------------------------------------

  const selectedCriticalMoments = await mapLimited(
    selectedCriticalMomentCandidates,
    3,
    signal,
    async (candidate) => {
      throwIfCancelled();

      let reason = candidate.moment.reason;

      try {
        const response = await api.post(
          "/api/games/explain-move",
          candidate.explanationRequest,
          { signal },
        );

        const verdict = response.data?.explanation?.verdict;

        if (typeof verdict === "string" && verdict.trim().length > 0) {
          reason = verdict.trim();
        }
      } catch (error) {
        throwIfCancelled();

        console.error(
          `AI Coach explanation failed for ply ${candidate.moment.ply}:`,
          error,
        );
      }

      return { ...candidate.moment, reason };
    },
  );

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

  const whiteTacticalPlay = finalizeTacticalPlay(tacticalPlayAccumulator, "w");

  const blackTacticalPlay = finalizeTacticalPlay(tacticalPlayAccumulator, "b");

  if (playerColor === "white" || playerColor === "black") {
    const tactical = playerColor === "white" ? whiteTacticalPlay : blackTacticalPlay;
    onProgress({ currentMove: totalMoves, totalMoves, percent: 95,
      currentNodeId: mainline.moves.at(-1)?.nodeId ?? null, phase: "analyzing" });
    try {
      await verifyPuzzles(reviewedMoves, mainline.positions, missedPuzzleNodes(tactical.events), playerColor, depth, signal, positions);
    } catch (error) {
      throwIfCancelled();
      console.error("Unable to verify all practice combinations", error);
    }
    throwIfCancelled();
  }

  // ------------------------------------------
  // BUILD PLAYER ANALYSIS
  // ------------------------------------------

  const spaceControl = analyzeGameSpaceControl(mainline);
  const development = analyzeGameDevelopment(mainline);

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
    currentNodeId: mainline.moves.at(-1)?.nodeId ?? null,
    phase: "saving",
  });

  const reviewPayload: ReviewSavePayload = {
    playerColor,
    engineVersion: ENGINE_VERSION,
    analysisVersion: ANALYSIS_VERSION,
    depth,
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

  await api.post(
    `/api/games/${gameId}/review`,
    {
      ...reviewPayload,
      mainlineSignature,
    },
    {
      signal,
    },
  ).catch(error => {
    if (api.isAxiosError(error) && (error.response?.status === 429 || error.response?.status === 403)) {
      void refreshAccess();
      throw new Error(error.response.data.message);
    }
    throw error;
  });
  void refreshAccess();

  throwIfCancelled();

  onProgress({
    currentMove: totalMoves,
    totalMoves,
    percent: 100,
    currentNodeId: mainline.moves.at(-1)?.nodeId ?? null,
    phase: "completed",
  });
}

// --------------------------------------------------
// MAIN HOOK
// --------------------------------------------------

export function useGameReviewAnalysis({
  gameId,
  nodes,
  enabled,
}: UseGameReviewAnalysisOptions): UseGameReviewAnalysisResult {
  const { jobs, enqueueReview, cancelReview } = useReviewManager();

  const [signatureResult, setSignature] = useState<{
    gameId: string;
    mainline: MainlineData;
    value: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);

  // ----------------------------------------------
  // EXTRACT MAINLINE
  // ----------------------------------------------

  const mainlineResult = useMemo<MainlineResult>(() => {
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
  }, [nodes]);

  const mainline = mainlineResult.data;

  // ----------------------------------------------
  // CALCULATE SIGNATURE
  // ----------------------------------------------

  useEffect(() => {
    if (!mainline || !gameId) {
      return;
    }

    let active = true;

    void createMainlineSignature(mainline.signaturePayload)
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
    signatureResult?.gameId === gameId && signatureResult.mainline === mainline
      ? signatureResult.value
      : null;

  // ----------------------------------------------
  // FIND THIS GAME'S GLOBAL JOB
  // ----------------------------------------------

  const job = useMemo(() => {
    if (!gameId || !signature) return undefined;

    return jobs.find(
      (item) => item.gameId === gameId && item.mainlineSignature === signature,
    );
  }, [jobs, gameId, signature]);

  const isQueued = job?.status === "queued";
  const isAnalyzing = job?.status === "running";

  // ----------------------------------------------
  // MAP MANAGER PROGRESS
  // ----------------------------------------------

  const progress = useMemo<ReviewProgress>(() => {
    if (!job) return INITIAL_PROGRESS;

    const phase = job.progress.phase === "queued" ? "idle" : job.progress.phase;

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

  const startAnalysis = useCallback(async (depth: ReviewDepth, side: ReviewSide) => {
    if (!gameId || !enabled) return;

    if (!mainline) {
      setError(mainlineResult.error ?? "Game mainline is not available.");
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

    if (job?.status === "queued" || job?.status === "running") {
      return;
    }

    setError(null);

    enqueueReview({
      gameId,
      depth,
      mainlineSignature: signature,
      totalMoves: mainline.moves.length,
      execute: (context) =>
        executeGameReview(gameId, mainline, signature, context, side),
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

    if (job.status === "queued" || job.status === "running") {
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
    queuePosition: jobs.filter(item => item.status === "queued").findIndex(item => item.id === job?.id) + 1,
    error: error ?? job?.error ?? null,
    job,
    startAnalysis,
    cancelAnalysis,
  };
}
