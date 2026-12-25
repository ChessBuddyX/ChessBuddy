"use client";

import AIAvatar from "@/app/components/ai/AIAvatar";
import ChessBoard from "@/app/components/chess/ChessBoard";
import MoveHistory, { MoveNavigation } from "@/app/components/chess/MoveHistory";
import axios from "axios";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  useChessGame,
  type SavedGameData,
} from "@/app/hooks/chess/useChessGame";

import type { AvatarCommentary } from "@/backend/ai/validation/avatarCommentary-validation";

import useChessEngine from "@/app/hooks/chess/useChessEngine";
import { useGameAutosave } from "@/app/hooks/chess/useGameAutosave";
import { useGameReview } from "@/app/hooks/review/useGameReview";
import { useGameReviewAnalysis } from "@/app/hooks/review/useGameReviewAnalysis";
import { REVIEW_DEPTH } from "@/backend/lib/game-review/config";

import {
  useMoveClassification,
  type Classification,
} from "@/app/hooks/chess/useMoveClassification";

import EvaluationGraph, {
  REVIEW_CLASSIFICATION_COLORS,
} from "@/app/components/review/EvaluationGraph";
import EngineLines from "../Engine/EngineLines";
import EvalBar from "../Engine/EvalBar";
import OpeningExplorer from "../opening/OpeningExplorer";

import type { MoveExplanationResult } from "@/backend/ai/validation/moveExplanation-validation";

import requestMoveExplanation from "@/backend/ai/requestMoveExplanation";

import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  ArrowUpDown,
  Maximize2,
  Minimize2,
  Brain,
  ChartNoAxesCombined,
  ChevronDown,
  Compass,
  Cpu,
  Lightbulb,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { BoardSettings, defaults } from "./BoardSettings";
import { useSearchParams } from "next/navigation";
// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface ChessWorkspaceProps {
  gameId: string;
}

interface LoadedGame extends SavedGameData {
  _id: string;
  title: string;
  __v: number;
}

interface WorkspaceGameProps {
  game: LoadedGame;
}

type SidebarTab = "analysis" | "coach" | "explore" | "review";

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
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

// --------------------------------------------------
// ANALYSIS TOGGLE
// --------------------------------------------------

function AnalysisToggle({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label="Toggle engine analysis"
      title={enabled ? "Turn analysis off" : "Turn analysis on"}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 max-lg:after:absolute max-lg:after:-inset-y-3 max-lg:after:-inset-x-1 cursor-pointer items-center rounded-full border transition-all duration-200 ${
        enabled
          ? "border-gold/60 bg-gold/20 shadow-[0_0_10px_rgba(250,204,21,0.2)]"
          : "border-border bg-background hover:border-purple/50"
      }`}
    >
      <span
        className={`size-3.5 rounded-full transition-transform duration-200 ${
          enabled
            ? "translate-x-4 bg-gold shadow-[0_0_8px_var(--gold)]"
            : "translate-x-0.5 bg-muted"
        }`}
      />
    </button>
  );
}

// --------------------------------------------------
// SIDEBAR TAB BUTTON
// --------------------------------------------------

function SidebarTabButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 border-b-2 px-1.5 py-2.5 text-[11px] font-semibold transition-colors ${
        active
          ? "border-gold bg-background/60 text-gold"
          : "border-transparent text-muted hover:bg-background/40 hover:text-foreground"
      }`}
    >
      <span className="text-lg">{icon}</span>
      <span className="max-w-full">{label}</span>
    </button>
  );
}

// ==================================================
// WORKSPACE GAME
// ==================================================

function WorkspaceGame({ game }: WorkspaceGameProps) {
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">(
    "white",
  );

  const [activeTab, setActiveTab] = useState<SidebarTab>("analysis");
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [prefs, setPrefs] = useState(defaults);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("chessbuddy.board.v1");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (
        ["Walnut", "Sage", "Ocean", "Violet"].includes(parsed.palette) &&
        Number.isFinite(parsed.width) &&
        parsed.width >= 360 &&
        parsed.width <= 520 &&
        ["symbols", "coordinates", "motion", "dock", "left"].every(
          (key) => typeof parsed[key] === "boolean",
        )
      ) {
        const frame = requestAnimationFrame(() => setPrefs(parsed));
        return () => cancelAnimationFrame(frame);
      }
    } catch {
      /* Storage may be disabled. Keep the defaults. */
    }
  }, []);
  const changePrefs = (value: typeof defaults) => {
    setPrefs(value);
    try {
      localStorage.setItem("chessbuddy.board.v1", JSON.stringify(value));
    } catch {
      /* The workspace still supports in-memory changes. */
    }
  };
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) return;
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]"))
        setFocus(false);
    };
    document.addEventListener("keydown", exit);
    return () => document.removeEventListener("keydown", exit);
  }, [focus]);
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
    initialVersion: game.__v,
    nodes,
    currentNodeId,
    forwardNodeIds,
    title: game.title,
    autoSave: false,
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

  const isAfterEngineReady =
    depth >= 10 || isAfterEngineComplete || Boolean(possibleMate);

  const isBeforeEngineReady =
    classificationEngine.depth >= 10 ||
    classificationEngine.isComplete ||
    Boolean(classificationEngine.possibleMate);

  const moveAccuracy = useMoveClassification({
    isEngineComplete: isBeforeEngineReady && isAfterEngineReady,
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

  const chessMoveAccuracy = moveAccuracy
    ? ACCURACY_LABELS[moveAccuracy]
    : undefined;

  // --------------------------------------------------
  // SHARED AI EXPLANATION CACHE
  // --------------------------------------------------

  // One combined result per move:
  // {
  //   verdict,
  //   points,
  //   longTermImpact,
  //   opponentResponse,
  //   takeaway,
  //   avatar
  // }

  const explanationCache = useRef(new Map<string, MoveExplanationResult>());

  // Tracks moves that currently have a request in progress.
  const explanationRequests = useRef(new Set<string>());

  // --------------------------------------------------
  // SHARED AI EXPLANATION STATE
  // --------------------------------------------------

  const [explanationState, setExplanationState] = useState<{
    nodeId: string;
    explanation: MoveExplanationResult | null;
    error: string | null;
  } | null>(null);

  const [explainingNodeId, setExplainingNodeId] = useState<string | null>(null);

  // First look in the cache.
  // If the move has not been cached, use the current state.
  const explanation =
    explanationState?.nodeId === currentNodeId
      ? explanationState.explanation
      : null;

  const explanationError =
    explanationState?.nodeId === currentNodeId ? explanationState.error : null;

  const explaining = explainingNodeId === currentNodeId;

  // --------------------------------------------------
  // AVATAR COMMENTARY
  // --------------------------------------------------

  // Avatar receives its commentary from the same AI Coach response.
  const avatarCommentary = explanation?.avatar ?? null;

  const keyMoves = reviewGraphMoves.filter(
    (m) => m.nodeId && /mistake|blunder|inaccuracy/i.test(m.classification),
  );
  const step = keyMoves.findIndex((m) => m.nodeId === currentNodeId);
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
  // --------------------------------------------------

  const saveStatus = {
    initializing: "Loading game...",
    unsaved: "Unsaved changes",
    saving: "Saving...",
    saved: "All changes saved",
    error: "Save failed",
    conflict: "Save conflict. Reload the latest game.",
  }[status];

  const canSave = status === "unsaved" || status === "error";

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <section
      data-focus={focus}
      className="cb-work flex w-full flex-col gap-3 xl:min-h-0 xl:flex-1"
    >
      {/* Compact single-row page header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
            {game.title}
          </h1>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <BoardSettings value={prefs} update={changePrefs} />
          <button
            className="cb-tool"
            type="button"
            title={focus ? "Exit focus mode" : "Focus mode"}
            aria-label="Focus mode"
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          >
            {focus ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`size-2 rounded-full ${
                status === "saved"
                  ? "bg-green-500"
                  : status === "error" || status === "conflict"
                    ? "bg-red-500"
                    : "bg-yellow-500"
              }`}
            />

            <span className="text-muted" role="status">
              {saveStatus}
            </span>
          </div>

          {status === "error" && canRetry ? (
            <button
              type="button"
              onClick={retrySave}
              className="cursor-pointer rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Retry Save
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void saveNow()}
              disabled={!canSave}
              className="cursor-pointer whitespace-nowrap rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === "saving" ? "Saving..." : "Save Game"}
            </button>
          )}
        </div>
      </header>

      {/* Main workspace */}
      <div
        data-left={prefs.left}
        style={{ "--panel-width": prefs.width + "px" } as React.CSSProperties}
        className="cb-grid grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-rows-1 xl:items-stretch"
      >
        <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-surface p-3.5 sm:p-4 xl:h-full xl:min-h-0 xl:justify-between">
          <div className="flex shrink-0 items-center justify-between gap-3">
            <span className="rounded-md border border-border bg-background px-3 py-1 text-xs font-medium text-muted">
              {turn === "w" ? "White to move" : "Black to move"}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAvatar((previous) => !previous)}
                aria-pressed={showAvatar}
                title={
                  showAvatar
                    ? "Disable ChessBuddy AI Avatar"
                    : "Enable ChessBuddy AI Avatar"
                }
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                  showAvatar
                    ? "border-gold/50 bg-gold/15 text-gold"
                    : "border-border bg-background text-muted hover:border-purple/40 hover:text-foreground"
                }`}
              >
                <span>Coach avatar</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setBoardOrientation((current) =>
                    current === "white" ? "black" : "white",
                  )
                }
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-gold transition-colors hover:border-gold/50 hover:bg-gold hover:text-primary-foreground"
                title="Flip board"
                aria-label="Flip board"
              >
                <ArrowUpDown size={16} />
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="cb-board-frame mx-auto flex w-full max-w-2xl items-stretch gap-2.5 sm:gap-3.5 xl:max-w-[min(42rem,max(18rem,calc(100dvh-13.5rem)))]">
              <div className="min-w-0 flex-1">
                <ChessBoard
                  prefs={prefs}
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
          <div className="min-[960px]:hidden">
            <MoveNavigation
              goToFirstMove={goToFirstMove}
              goToPreviousMove={goToPreviousMove}
              goToNextMove={goToNextMove}
              goToLastMove={goToLastMove}
              canGoBack={canGoBack}
              canGoForward={canGoForward}
            />
          </div>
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
            <SidebarTabButton
              active={activeTab === "analysis"}
              label="Analysis"
              icon={<ChartNoAxesCombined size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("analysis")}
            />

            <SidebarTabButton
              active={activeTab === "coach"}
              label="AI Coach"
              icon={<Cpu size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("coach")}
            />

            <SidebarTabButton
              active={activeTab === "explore"}
              label="Explore"
              icon={<Compass size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("explore")}
            />

            <SidebarTabButton
              active={activeTab === "review"}
              label="Review"
              icon={<ClipboardCheck size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("review")}
            />
          </div>

          {/* Active tab content */}
          <div
            className={`min-h-0 min-w-0 overflow-x-hidden overflow-y-auto ${
              isHistoryCollapsed
                ? "flex-1"
                : activeTab === "analysis"
                  ? "max-h-[58%] shrink-0"
                  : "flex-1"
            }`}
          >
            {/* ANALYSIS TAB */}
            {activeTab === "analysis" && (
              <div className="flex flex-col">
                <div
                  className={`flex shrink-0 items-center justify-between gap-3 px-4 py-3 ${
                    showAnalysis ? "border-b border-border" : ""
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <AnalysisToggle
                      enabled={showAnalysis}
                      onChange={() => setShowAnalysis((previous) => !previous)}
                    />

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight text-foreground">
                        Analysis
                      </p>

                      <p
                        className="mt-0.5 truncate text-xs font-medium text-purple"
                        title={opening?.name ?? "Starting Position"}
                      >
                        {opening?.name ?? "Starting Position"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="whitespace-nowrap text-xs text-muted">
                      Stockfish 19 Lite
                    </span>
                    <span className="rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-gold tabular-nums">
                      Depth {depth}
                    </span>
                  </div>
                </div>

                {showAnalysis && (
                  <EngineLines
                    isAnalyzing={!isAfterEngineComplete}
                    lines={topMoves}
                    className="bg-transparent"
                  />
                )}
              </div>
            )}

            {/* AI COACH TAB */}
            {activeTab === "coach" && (
              <div className="flex min-h-full flex-col gap-5 p-4">
                <div className="relative overflow-hidden rounded-xl border-b border-gold bg-linear-to-br from-surface-elevated/90 to-surface/90 p-4">
                  <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-purple/30 blur-3xl" />

                  <div className="relative flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold">
                      <Brain size={17} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold tracking-tight text-foreground">
                        AI Move Coach
                      </h3>

                      <p className="mt-0.5 text-[11px] text-muted">
                        Understand the ideas behind every move.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleExplainMove}
                    disabled={
                      !parentNode ||
                      !currentNode.move ||
                      !moveAccuracy ||
                      explaining ||
                      !isAfterEngineReady ||
                      !isBeforeEngineReady ||
                      (!isAfterEngineComplete &&
                        !topMoves.some((line) => line.multipv === 1))
                    }
                    className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-gold/30 bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-[0_4px_20px_rgba(250,204,21,0.08)] transition-all duration-200 hover:border-gold/60 hover:shadow-[0_4px_24px_rgba(250,204,21,0.16)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                  >
                    {explaining ? (
                      <>
                        <LoaderCircle size={16} className="animate-spin" />
                        Analyzing position...
                      </>
                    ) : (
                      <>
                        Explain Selected Move
                        <ArrowRight
                          size={14}
                          className="ml-auto opacity-60 transition-transform group-hover:translate-x-1"
                        />
                      </>
                    )}
                  </button>

                  {!currentNode.move && (
                    <p className="text-center text-[11px] text-muted">
                      Select a move from Game History first.
                    </p>
                  )}
                </div>

                {explanationError && (
                  <div className="flex gap-2.5 rounded-lg border border-red-400/20 bg-red-400/5 p-3">
                    <AlertCircle
                      size={15}
                      className="mt-0.5 shrink-0 text-red-400"
                    />

                    <p className="text-xs leading-relaxed text-red-300">
                      {explanationError}
                    </p>
                  </div>
                )}

                {explanation && (
                  <div className="space-y-5 border-t border-border pt-5">
                    <section className="relative overflow-hidden rounded-xl border border-gold bg-linear-to-br from-gold/10 via-surface to-surface p-3.5">
                      <div className="mb-2 flex items-center gap-2">
                        <Sparkles size={13} className="text-gold" />

                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
                          Move insight
                        </p>
                      </div>

                      <p className="text-[13px] font-medium leading-relaxed text-foreground">
                        {explanation.verdict}
                      </p>
                    </section>

                    <section>
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple">
                          Key learning points
                        </p>

                        <span className="text-[10px] text-muted">
                          {explanation.points.length} insights
                        </span>
                      </div>

                      <ol className="space-y-2.5">
                        {explanation.points.map((point, index) => (
                          <li
                            key={`${point.category}-${index}`}
                            className="group flex gap-3 rounded-lg border border-border/70 bg-surface/70 p-3 transition-colors hover:border-purple/25 hover:bg-surface-elevated/70"
                          >
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-gold/20 bg-gold/10 text-[11px] font-bold text-gold">
                              0{index + 1}
                            </span>

                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-foreground">
                                {point.title}
                              </p>

                              <p className="mt-1.5 text-xs leading-[1.7] text-muted">
                                {point.explanation}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </section>

                    <details className="group overflow-hidden rounded-xl border border-border bg-surface/60">
                      <summary className="flex cursor-pointer list-none items-center justify-between p-3.5 text-xs font-semibold text-muted transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                        <span className="flex items-center gap-2">
                          <BookOpen size={14} className="text-purple" />
                          More position details
                        </span>

                        <ChevronDown
                          size={15}
                          className="transition-transform duration-200 group-open:rotate-180"
                        />
                      </summary>

                      <div className="space-y-4 border-t border-border/70 px-3.5 py-4">
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-purple">
                            Long-term impact
                          </p>

                          <p className="text-xs leading-[1.7] text-muted">
                            {explanation.longTermImpact}
                          </p>
                        </div>

                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-blue">
                            Opponent&apos;s response
                          </p>

                          <p className="text-xs leading-[1.7] text-muted">
                            {explanation.opponentResponse}
                          </p>
                        </div>

                        <div className="rounded-lg border border-gold/15 bg-gold/5 p-3">
                          <p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-gold">
                            <Lightbulb size={13} />
                            Learning takeaway
                          </p>

                          <p className="text-xs leading-[1.7] text-foreground/90">
                            {explanation.takeaway}
                          </p>
                        </div>
                      </div>
                    </details>

                    <button
                      type="button"
                      onClick={handleRegenerateExplanation}
                      disabled={explaining}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface/50 px-3 py-2.5 text-xs font-medium text-muted transition-all hover:border-purple/30 hover:bg-surface-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RefreshCw
                        size={13}
                        className={explaining ? "animate-spin" : ""}
                      />
                      Regenerate explanation
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* EXPLORE TAB */}
            {activeTab === "explore" && (
              <div className="min-h-full min-w-0">
                <OpeningExplorer
                  fen={fen}
                  className="min-h-full"
                  onPlayMove={(uci) => {
                    const from = uci.slice(0, 2);
                    const to = uci.slice(2, 4);

                    const promotion = uci[4] as
                      | "q"
                      | "r"
                      | "b"
                      | "n"
                      | undefined;

                    handlePieceDrop(from, to, promotion ?? "q");
                  }}
                />
              </div>
            )}

            {/* GAME REVIEW TAB */}
            {activeTab === "review" && (
              <div className="flex min-h-full flex-col gap-3 p-3.5">
                {gameReview.isLoading && (
                  <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-background/75 p-3.5">
                    <LoaderCircle
                      size={18}
                      className="shrink-0 animate-spin text-gold"
                    />

                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Checking saved review
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        Looking for an existing analysis...
                      </p>
                    </div>
                  </div>
                )}

                {(reviewAnalysis.isAnalyzing || reviewAnalysis.isQueued) && (
                  <div className="rounded-xl border border-border/80 bg-background/75 p-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <LoaderCircle
                          size={16}
                          className="shrink-0 animate-spin text-gold"
                        />

                        <p className="truncate text-xs font-semibold text-foreground">
                          {reviewAnalysis.isQueued
                            ? "Review queued..."
                            : reviewAnalysis.progress.phase === "saving"
                              ? "Saving game review..."
                              : "Analyzing your game..."}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-gold tabular-nums">
                          Depth {REVIEW_DEPTH}
                        </span>

                        <button
                          type="button"
                          onClick={reviewAnalysis.cancelAnalysis}
                          className="cursor-pointer rounded-md p-1 text-muted transition-colors hover:bg-red-400/10 hover:text-red-400"
                          aria-label="Cancel game review"
                          title="Cancel review"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    </div>

                    {reviewAnalysis.isQueued ? (
                      <p className="text-[11px] text-muted">
                        Waiting for an available Stockfish worker.
                      </p>
                    ) : (
                      <>
                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted tabular-nums">
                          <span>
                            Move {reviewAnalysis.progress.currentMove} of{" "}
                            {reviewAnalysis.progress.totalMoves}
                          </span>

                          <span className="font-semibold text-foreground">
                            {reviewAnalysis.progress.percent}%
                          </span>
                        </div>

                        <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                          <div
                            className="h-full rounded-full bg-gold transition-all duration-300"
                            style={{
                              width: `${reviewAnalysis.progress.percent}%`,
                            }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}

                {gameReview.isReady && gameReview.review && (
                  <div className="space-y-3">
                    {/* Review metadata & depth */}
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-background/75 px-3.5 py-2">
                      <div className="flex items-center gap-2">
                        <ChartNoAxesCombined size={14} className="text-gold" />
                        <span className="text-xs font-semibold text-foreground">
                          Game Review
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-gold tabular-nums">
                          Depth {gameReview.review.depth ?? REVIEW_DEPTH}
                        </span>
                        <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-muted tabular-nums">
                          {gameReview.review.moves.length} moves
                        </span>
                      </div>
                    </div>

                    {/* Player Accuracy */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="size-2.5 rounded-xs border border-white/40 bg-white"
                            aria-hidden="true"
                          />
                          <span className="text-[11px] font-medium text-muted">
                            White accuracy
                          </span>
                        </div>

                        <p className="mt-1 text-xl font-bold tracking-tight text-foreground tabular-nums">
                          {gameReview.review.white.accuracy.toFixed(1)}%
                        </p>
                      </div>

                      <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="size-2.5 rounded-xs border border-white/25 bg-[#1b1b1f]"
                            aria-hidden="true"
                          />
                          <span className="text-[11px] font-medium text-muted">
                            Black accuracy
                          </span>
                        </div>

                        <p className="mt-1 text-xl font-bold tracking-tight text-foreground tabular-nums">
                          {gameReview.review.black.accuracy.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    {/* Evaluation Graph */}
                    <EvaluationGraph
                      moves={reviewGraphMoves}
                      currentNodeId={currentNodeId}
                      onSelectMove={(nodeId) => {
                        if (nodeId) goToNode(nodeId);
                      }}
                    />

                    {keyMoves.length > 0 && (
                      <div className="rounded-xl border border-border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">Review mistakes</span>
                          <span className="text-muted">
                            {step + 1} / {keyMoves.length}
                          </span>
                        </div>
                        <p aria-live="polite" className="my-2 text-muted">
                          {step < 0
                            ? "Step through inaccuracies, mistakes and blunders on the board."
                            : `Ply ${keyMoves[step].ply} · ${keyMoves[step].classification}`}
                        </p>
                        <div className="flex gap-3">
                          <button
                            className="cb-tool flex-1"
                            disabled={step <= 0}
                            onClick={() => goToNode(keyMoves[step - 1].nodeId)}
                          >
                            Previous
                          </button>
                          <button
                            className="cb-tool flex-1"
                            onClick={() =>
                              goToNode(
                                keyMoves[(step + 1) % keyMoves.length].nodeId,
                              )
                            }
                          >
                            {step < 0
                              ? "Start"
                              : step === keyMoves.length - 1
                                ? "Restart"
                                : "Next"}
                          </button>
                        </div>
                      </div>
                    )}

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
                                className={`text-center text-xs font-semibold tabular-nums ${
                                  whiteCount > 0
                                    ? "text-foreground"
                                    : "text-muted/45"
                                }`}
                              >
                                {whiteCount}
                              </span>

                              <span
                                className={`text-center text-xs font-semibold tabular-nums ${
                                  blackCount > 0
                                    ? "text-foreground"
                                    : "text-muted/45"
                                }`}
                              >
                                {blackCount}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Detailed Report CTA */}
                    <Link
                      href={`/games/${game._id}/review`}
                      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-gold/30 bg-gold/5 px-3.5 py-2.5 transition-all hover:border-gold/60 hover:bg-gold/10"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-gold">
                          <ChartNoAxesCombined size={16} />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            Detailed Game Report
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            Phases, mistakes & critical moments
                          </p>
                        </div>
                      </div>

                      <ArrowRight
                        size={15}
                        className="shrink-0 text-gold transition-transform group-hover:translate-x-0.5"
                      />
                    </Link>
                  </div>
                )}

                {gameReview.needsAnalysis &&
                  !reviewAnalysis.isAnalyzing &&
                  !reviewAnalysis.isQueued && (
                    <div className="rounded-xl border border-border/80 bg-background/75 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-foreground">
                          {gameReview.review
                            ? "This game has changed."
                            : "Your game has not been reviewed yet."}
                        </p>

                        <span className="shrink-0 rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-gold tabular-nums">
                          Depth {REVIEW_DEPTH}
                        </span>
                      </div>

                      <p className="mt-1 text-[11px] leading-relaxed text-muted">
                        Start Stockfish analysis to review your moves and
                        calculate accuracy for both players.
                      </p>

                      <button
                        type="button"
                        onClick={() => void reviewAnalysis.startAnalysis()}
                        className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        <ChartNoAxesCombined size={15} />
                        Start Review
                      </button>
                    </div>
                  )}

                {(gameReview.error || reviewAnalysis.error) && (
                  <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-3">
                    <p className="text-xs text-red-400">
                      {reviewAnalysis.error || gameReview.error}
                    </p>
                  </div>
                )}

                {reviewAnalysis.job?.status === "failed" && (
                  <button
                    type="button"
                    onClick={() => void reviewAnalysis.startAnalysis()}
                    className="cursor-pointer rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-gold/50"
                  >
                    Retry analysis
                  </button>
                )}
              </div>
            )}
          </div>

          {/* GAME HISTORY */}
          <div
            className={`flex min-h-0 flex-col ${
              isHistoryCollapsed
                ? "shrink-0"
                : activeTab === "analysis"
                  ? "min-h-0 flex-1"
                  : "h-[35%] min-h-40 shrink-0"
            }`}
          >
            <div
              className={
                isHistoryCollapsed
                  ? "flex-none overflow-hidden"
                  : "min-h-0 flex-1 overflow-hidden"
              }
            >
              <MoveHistory
                nodes={nodes}
                currentNodeId={currentNodeId}
                goToNode={goToNode}
                goToFirstMove={goToFirstMove}
                goToPreviousMove={goToPreviousMove}
                goToNextMove={goToNextMove}
                goToLastMove={goToLastMove}
                canGoBack={canGoBack}
                canGoForward={canGoForward}
                isCollapsed={isHistoryCollapsed}
                onToggleCollapse={() =>
                  setIsHistoryCollapsed((previous) => !previous)
                }
              />
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

// ==================================================
// PAGE COMPONENT
// ==================================================

export default function ChessWorkspace({ gameId }: ChessWorkspaceProps) {
  const [game, setGame] = useState<LoadedGame | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchGame() {
      try {
        setLoading(true);
        setError(null);

        const response = await axios.get(`/api/games/${gameId}`);
        const responseData = response.data;

        const savedGame =
          responseData.game ??
          responseData.data?.game ??
          responseData.data ??
          responseData;

        if (
          !savedGame ||
          typeof savedGame !== "object" ||
          !savedGame._id ||
          typeof savedGame.__v !== "number" ||
          !savedGame.nodes ||
          !savedGame.currentNodeId
        ) {
          throw new Error("Invalid game data received");
        }

        if (active) {
          setGame(savedGame as LoadedGame);
        }
      } catch (err) {
        if (!active) return;

        if (axios.isAxiosError(err)) {
          setError(err.response?.data?.message ?? "Unable to load this game.");
        } else {
          setError(
            err instanceof Error ? err.message : "Something went wrong.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchGame();

    return () => {
      active = false;
    };
  }, [gameId]);

  if (loading) {
    return (
      <div role="status" className="cb-loading">
        Loading your chess game…
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center">
        <p className="font-medium text-red-500">{error ?? "Game not found."}</p>
      </div>
    );
  }

  return <WorkspaceGame game={game} />;
}
