"use client";

import { detectSide, useChessComName } from "@/app/chessProfiles";
import { Allowance, useAccess } from "@/app/AccessSession";
import AIAvatar from "@/app/components/ai/AIAvatar";
import ChessBoard from "@/app/components/chess/ChessBoard";
import CoachNotes from "./CoachNotes";
import { downloadPgn } from "./downloadPgn";
import { Locked, SampleRows, useGuest } from "../guest/GuestProvider";
import SaveAnalysis from "./SaveAnalysis";
import PositionEditor from "./PositionEditor";
import { palettes } from "../../themes";
import { DEFAULT_POSITION } from "chess.js";
import MoveHistory from "@/app/components/chess/MoveHistory";
import sidebar from "./WorkspaceSidebar.module.css";
import frame from "./BoardFrame.module.css";
import MobileChessWorkspace, { type SidebarTab } from "./MobileChessWorkspace";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import { api } from "@/app/apiClient";
import Link from "next/link";
import ReviewResults from "../review/ReviewResults";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  appendLine,
  createInitialState,
  useChessGame,
  type SavedGameData,
} from "@/app/hooks/chess/useChessGame";

import type { AvatarCommentary } from "@/backend/ai/validation/avatarCommentary-validation";

import useChessEngine from "@/app/hooks/chess/useChessEngine";
import { useThreatMove } from "@/app/hooks/chess/useThreatMove";
import { useGameAutosave } from "@/app/hooks/chess/useGameAutosave";
import { useGameReview } from "@/app/hooks/review/useGameReview";
import { useGameReviewAnalysis } from "@/app/hooks/review/useGameReviewAnalysis";
import { reviewName } from "@/backend/lib/game-review/config";
import ReviewOptions from "@/app/components/review/ReviewOptions";
import ReviewPractice from "@/app/components/review/ReviewPractice";

import {
  ACCURACY_LABELS,
  useMoveClassification,
} from "@/app/hooks/chess/useMoveClassification";


import EngineLines from "../Engine/EngineLines";
import EvalBar from "../Engine/EvalBar";
import OpeningExplorer from "../opening/OpeningExplorer";

import type { MoveExplanationResult } from "@/backend/ai/validation/moveExplanation-validation";

import requestMoveExplanation from "@/backend/ai/requestMoveExplanation";

import {
  ClipboardCheck,
  ArrowUpDown,
  Speech,
  Maximize2,
  Minimize2,
  ChartNoAxesCombined,
  Compass,
  Cpu,
  LoaderCircle,
  X,
} from "lucide-react";
import { BoardSettings, mobilePalettes, useBoardPreferences } from "./BoardSettings";
import { useSearchParams } from "next/navigation";
// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface ChessWorkspaceProps {
  gameId: string;
}

interface LoadedGame extends SavedGameData {
  source?: import("@/types/chess/game").GameSource;
  metadata?: import("@/types/chess/game").GameMetadata;
  playerColor?: "white" | "black";
  _id: string;
  title: string;
  __v: number;
}

const unnamedPlayers: NonNullable<LoadedGame["metadata"]> = {};

interface WorkspaceGameProps {
  game?: LoadedGame;
  initialFen?: string;
  setupMove?: string;
  orientation?: "white" | "black";
}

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
      className={sidebar.tab}
    >
      <span className="text-lg">{icon}</span>
      <span className="max-w-full">{label}</span>
    </button>
  );
}

// ==================================================
// WORKSPACE GAME
// ==================================================

export function WorkspaceGame({ game, initialFen, setupMove, orientation }: WorkspaceGameProps) {
  const { guest, prompt } = useGuest();
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const isAnalysis = !game;
  const title = game?.title ?? "Analysis";
  const [names, setNames] = useState({ white: "", black: "" });
  const renamePlayer = useCallback((side: "white" | "black", name: string) => {
    setNames(previous => previous[side] === name ? previous : { ...previous, [side]: name });
  }, []);
  const profileName = useChessComName();
  const detectedSide = detectSide(game, profileName);
  const [manualOrientation, setBoardOrientation] = useState<"white" | "black">();
  const boardOrientation = manualOrientation ?? detectedSide ?? orientation ?? "white";

  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  const activeTab: SidebarTab = (game && tab === "review") || tab === "coach" || tab === "explore" ? tab : "analysis";
  const panelRef = useRef<HTMLDivElement>(null);
  function setActiveTab(value: SidebarTab) {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", value);
    window.history.replaceState(null, "", url);
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }
  const [showAnalysis, setShowAnalysis] = useState(isAnalysis);
  const mobile = useMediaQuery("(width < 64rem)");
  const [prefs, changePrefs] = useBoardPreferences(mobile);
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
  const normalHistory = useState(false);
  const reviewHistory = useState(true);
  const [isHistoryCollapsed, setIsHistoryCollapsed] = activeTab === "review" ? reviewHistory : normalHistory;

  // --------------------------------------------------
  // CHESS GAME
  // --------------------------------------------------

  const [initialAnalysis] = useState(() => {
    if (!initialFen) return;
    const root = createInitialState(initialFen);
    if (!setupMove) return root;
    try {
      const line = appendLine(root, [setupMove], 1);
      if (line) return { ...line.state, currentNodeId: "root" };
    } catch {
      // A malformed move in a shared URL should not discard a valid position.
    }
    return root;
  });
  const chess = useChessGame(game ?? initialAnalysis);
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
    goToLastMove,
    canGoBack,
    canGoForward,
  } = chess;

  const requestedNodeId = game ? searchParams.get("nodeId") : null;
  const openingLabel = opening?.name ?? (nodes.root.fen === DEFAULT_POSITION ? "Starting Position" : "Custom position");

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

  // Imported games can reuse node IDs from the previous analysis.
  const explanationKey = JSON.stringify([currentNodeId, currentNode.move?.before, fen]);
  const explanationKeyRef = useRef(explanationKey);

  useEffect(() => {
    explanationKeyRef.current = explanationKey;
  }, [explanationKey]);

  // --------------------------------------------------
  // GAME REVIEW
  // --------------------------------------------------

  const gameReview = useGameReview({
    gameId: game?._id ?? null,
    nodes,
  });

  const access = useAccess();
  const remainingReviews = access?.remaining?.reviews;
  const reviewAnalysis = useGameReviewAnalysis({
    gameId: game?._id ?? null,
    nodes,
    enabled: gameReview.needsAnalysis || gameReview.isReady,
  });

  const { refreshReview } = gameReview;
  const [practiceFeedback, setPracticeFeedback] = useState("");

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

    return gameReview.review.moves.map(move => {
      const nodeId = move.nodeId && nodes[move.nodeId] ? move.nodeId : mainlineNodeIds[move.ply - 1] ?? "";
      const played = nodes[nodeId]?.move;
      const white = played ? played.color === "w" : move.ply % 2 === 1;
      const number = played?.before?.split(" ")[5] || Math.ceil(move.ply / 2);
      return { ...move, nodeId, before: played?.before,
        side: white ? "white" as const : "black" as const,
        notation: number + (white ? ". " : "… ") + (played?.san ?? ""),
      };
    });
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
    gameId: game?._id ?? null,
    initialVersion: game?.__v ?? 0,
    nodes,
    currentNodeId,
    forwardNodeIds,
    title,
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
    multiPV: isAnalysis ? prefs.lineCount : 5,
  });

  const bestMove = topMoves[0]?.move;
  const threatMove = useThreatMove(fen, isAnalysis && showAnalysis && prefs.threatArrow);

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
    enabled: !!previousFen,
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
    explanationState?.nodeId === explanationKey
      ? explanationState.explanation
      : null;

  const explanationError =
    explanationState?.nodeId === explanationKey ? explanationState.error : null;

  const explaining = explainingNodeId === explanationKey;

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

      const requestedNodeId = explanationKey;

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
        if (explanationKeyRef.current === requestedNodeId) {
          setExplanationState({
            nodeId: requestedNodeId,
            explanation: result,
            error: null,
          });
        }
      } catch (error) {
        if (explanationKeyRef.current === requestedNodeId) {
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
    [explanationKey, currentNode, parentNode, engineAnalysis, moveAccuracy],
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
    if (isAnalysis || (!showAvatar && !showAnalysis)) return;

    if (!currentNode.move || !parentNode) return;

    if (!previousFen || !moveAccuracy) return;

    // Wait for Stockfish analysis (or forced-mate / terminal completion) of both positions.
    if (!isAfterEngineReady) return;
    if (!isBeforeEngineReady) return;

    // Don't request if this move already has a cached result.
    if (explanationCache.current.has(explanationKey)) return;

    // Don't request if the move already has an active request.
    if (explanationRequests.current.has(explanationKey)) return;

    void loadMoveExplanation();
  }, [
    isAnalysis,
    showAnalysis,
    showAvatar,
    explanationKey,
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

  const saveStatus = isAnalysis ? "" : {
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

  const retry = status === "error" && canRetry;
  const mobileSaveLabel = {
    initializing: "Loading",
    saved: "Saved",
    unsaved: "Save",
    saving: "Saving...",
    error: retry ? "Retry" : "Save",
    conflict: "Conflict",
  }[status];
  const saveButton = isAnalysis ? (
    <SaveAnalysis analysis={{ nodes, currentNodeId, forwardNodeIds, metadata: names }} />
  ) : (
    <button
      type="button"
      aria-label={mobile ? `Save game. ${saveStatus}` : undefined}
      disabled={!canSave}
      onClick={retry ? retrySave : () => void saveNow()}
      className="cursor-pointer whitespace-nowrap rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground transition-opacity enabled:hover:opacity-90 disabled:cursor-not-allowed max-lg:disabled:bg-surface-elevated max-lg:disabled:text-muted lg:rounded-xl lg:px-3.5 lg:py-1.5 lg:disabled:opacity-50"
    >
      {mobile ? mobileSaveLabel : retry ? "Retry Save" : status === "saving" ? "Saving..." : "Save Game"}
    </button>
  );
  const flipBoard = () => setBoardOrientation(boardOrientation === "white" ? "black" : "white");
  const boardActions = (
    <>
      {isAnalysis && (
        <PositionEditor fen={fen} orientation={boardOrientation}
          colors={(mobile ? mobilePalettes : palettes)[prefs.palette]}
          hasMoves={!!nodes.root.childrenIds.length}
          load={(state, players) => {
            chess.loadGame(state);
            if (players) setNames(players);
            setIsHistoryCollapsed(false);
          }} />
      )}
      <BoardSettings value={prefs} update={changePrefs} mobile={mobile} analysis={isAnalysis} />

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
    </>
  );
  const board = (
    <ChessBoard
      playerNames={game ? game.metadata ?? unnamedPlayers : names}
      onPlayerNameChange={isAnalysis ? renamePlayer : undefined}
      captureHistory={chess.history}
      prefs={prefs}
      colors={mobile ? mobilePalettes[prefs.palette] : undefined}
      position={fen}
      bestMove={showAnalysis && (!isAnalysis || prefs.bestArrow) ? bestMove : undefined}
      threatMove={threatMove}
      enableToT
      moveAccuracy={chessMoveAccuracy}
      lastMove={currentNode.move}
      onPieceDrop={handlePieceDrop}
      boardOrientation={boardOrientation}
      showAccuracy={showAnalysis}
    />
  );
  const meter = showAnalysis && (!isAnalysis || prefs.evalBar) && (
    <EvalBar
      evaluation={positionEvaluation}
      mate={possibleMate ? Number(possibleMate) : null}
      height="auto"
      orientation={boardOrientation}
    />
  );
  const avatar = !isAnalysis && showAvatar && (
    <AIAvatar
      docked={!mobile && prefs.dock}
      moveId={explanationKey}
      classification={moveAccuracy}
      commentary={avatarCommentary as AvatarCommentary | null}
      loading={avatarLoading}
      enabled={showAvatar}
      onClose={() => setShowAvatar(false)}
    />
  );
  const avatarToggle = !isAnalysis && (
    <button
      type="button"
      onClick={() => setShowAvatar((previous) => !previous)}
      aria-pressed={showAvatar}
      title={
        showAvatar
          ? "Disable ChessBuddy AI Avatar"
          : "Enable ChessBuddy AI Avatar"
      }
      className={!mobile ? frame.toggle : `inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
        showAvatar
          ? "border-gold/50 bg-gold/15 text-gold"
          : "border-border bg-background text-muted hover:border-purple/40 hover:text-foreground"
      }`}
    >
      {!mobile && <Speech size={17} aria-hidden />}
      <span>Coach avatar</span>
    </button>
  );
  const history = (
    <MoveHistory
      nodes={nodes}
      actions={isAnalysis ? chess : undefined}
      currentNodeId={currentNodeId}
      goToNode={goToNode}
      goToFirstMove={goToFirstMove}
      goToPreviousMove={goToPreviousMove}
      currentPath={chess.currentPath}
      goToNextMove={chess.goToNextMove}
      goToLastMove={goToLastMove}
      canGoBack={canGoBack}
      canGoForward={canGoForward}
      isCollapsed={!mobile && isHistoryCollapsed}
      onToggleCollapse={() =>
        setIsHistoryCollapsed((previous) => !previous)
      }
    />
  );

  async function copyNotation(format: "PGN" | "FEN") {
    const text = format === "PGN" ? chess.pgn : fen;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
    } catch {
      setCopiedText(null);
      window.prompt(format === "PGN" ? "Copy the game (PGN)" : "Copy the position (FEN)", text);
    }
  }

  const panel = (
    <>
      {/* ANALYSIS TAB */}
      {activeTab === "analysis" && (
        <div className="flex flex-col">
          <div
            className={`${sidebar.analysisHeader} flex shrink-0 items-center justify-between gap-3 px-4 py-3 ${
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
                  title={openingLabel}
                >
                  {openingLabel}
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

          {isAnalysis && <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2 text-xs font-semibold text-primary">
            <button type="button" onClick={() => copyNotation("PGN")}>
              {copiedText === chess.pgn ? "PGN copied" : "Copy PGN"}
            </button>
            <button type="button" onClick={() => copyNotation("FEN")}>
              {copiedText === fen ? "FEN copied" : "Copy FEN"}
            </button>
            <button onClick={() => downloadPgn(chess.pgn)}>Download PGN</button>
            {guest && <button onClick={() => prompt("review")}>Unlock review</button>}
          </div>}
          {showAnalysis && (!isAnalysis || prefs.engineLines) && (
            <EngineLines
              onPlayLine={isAnalysis ? chess.playLine : undefined}
              isAnalyzing={!isAfterEngineComplete}
              lines={isAnalysis ? topMoves.slice(0, prefs.lineCount) : topMoves}
              className={`${sidebar.engine} bg-transparent max-lg:[&>header]:hidden`}
            />
          )}
        </div>
      )}

      {guest && (activeTab === "coach" || activeTab === "explore") && <div className="p-3">
        <Locked feature={activeTab === "coach" ? "coach" : "explorer"}>
          <SampleRows rows={activeTab === "coach" ? ["Move explanation", "What to watch for", "Another candidate"] : ["1. e4 · 45%", "1. d4 · 36%", "1. Nf3 · 12%"]}/>
        </Locked>
      </div>}
      {/* AI COACH TAB */}
      {!guest && activeTab === "coach" && (
        <CoachNotes
          move={lastMove}
          opening={opening?.name}
          classification={chessMoveAccuracy}
          explanation={explanation}
          error={explanationError}
          explaining={explaining}
          ready={Boolean(
            parentNode && lastMove && moveAccuracy &&
            isAfterEngineReady && isBeforeEngineReady &&
            (isAfterEngineComplete || topMoves.some(line => line.multipv === 1))
          )}
          onExplain={handleExplainMove}
          onRegenerate={handleRegenerateExplanation}
        />
      )}

      {/* EXPLORE TAB */}
      {!guest && activeTab === "explore" && (
        <div className="min-h-full min-w-0">
          <OpeningExplorer
            moveList={isAnalysis}
            fen={fen}
            className={`${sidebar.explorer} min-h-full`}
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
      {game && activeTab === "review" && (
        <div className="review-panel flex min-h-full flex-col gap-4 px-3.5 pb-5">
          <Allowance feature="reviews" />
          {gameReview.isLoading && <div className="space-y-4 pt-3">
            <div role="status" className="flex items-center gap-3 rounded-xl border border-border/80 bg-background/75 p-3.5">
              <LoaderCircle
                size={18}
                className="shrink-0 motion-safe:animate-spin text-gold"
              />

              <div>
                <p className="text-xs font-semibold text-foreground">
                  Checking saved review
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Loading accuracy and move analysis…
                </p>
              </div>
            </div>
            <div aria-hidden className="grid grid-cols-2 gap-3 motion-safe:animate-pulse">
              <div className="h-20 rounded-lg bg-surface-elevated"/>
              <div className="h-20 rounded-lg bg-surface-elevated"/>
              <div className="col-span-2 h-36 rounded-lg bg-surface-elevated"/>
            </div>
          </div>}

          {(gameReview.error || reviewAnalysis.error) && (
            <div role="alert" className="rounded-xl border border-red-400/20 bg-red-400/5 p-3">
              <p className="text-xs text-red-400">
                {reviewAnalysis.error || gameReview.error}
                {gameReview.error && <button className="ml-3 underline" onClick={() => void refreshReview()}>Retry</button>}
              </p>
            </div>
          )}

          {reviewAnalysis.job && (reviewAnalysis.isAnalyzing || reviewAnalysis.isQueued) && (
            <div className="rounded-xl border border-border/80 bg-background/75 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <LoaderCircle
                    size={16}
                    className="shrink-0 motion-safe:animate-spin text-gold"
                  />

                  <p className="text-sm font-semibold text-foreground">
                    {reviewAnalysis.isQueued
                      ? "Review queued..."
                      : reviewAnalysis.progress.phase === "saving"
                        ? "Saving · Cannot cancel now"
                        : "Analyzing your game..."}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-xs font-semibold text-gold tabular-nums">
                    {reviewName(reviewAnalysis.job.depth)} · Depth {reviewAnalysis.job.depth}
                  </span>

                  <button
                    type="button"
                    onClick={reviewAnalysis.cancelAnalysis}
                    disabled={reviewAnalysis.progress.phase === "saving"}
                    className="cursor-pointer rounded-md p-3 text-muted transition-colors hover:bg-red-400/10 hover:text-red-400 disabled:invisible"
                    aria-label="Cancel game review"
                    title="Cancel review"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {reviewAnalysis.isQueued ? (
                <p className="text-xs text-muted">
                  Waiting for Stockfish · Queue position {reviewAnalysis.queuePosition}
                </p>
              ) : (
                <>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-muted tabular-nums">
                    <span>
                      Half-move {reviewAnalysis.progress.currentMove} of{" "}
                      {reviewAnalysis.progress.totalMoves}
                    </span>

                    <span className="font-semibold text-foreground">
                      {reviewAnalysis.progress.percent}%
                    </span>
                  </div>

                  <div role="progressbar" aria-label="Game review" aria-valuenow={reviewAnalysis.progress.percent} className="h-2.5 overflow-hidden rounded-full bg-surface-elevated">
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

          {gameReview.isReady && gameReview.review && <>
            {(reviewAnalysis.isAnalyzing || reviewAnalysis.isQueued) &&
              <p className="text-muted">Previous results · These will update when analysis finishes.</p>}
            <ReviewResults review={gameReview.review} gameId={game._id} names={game.metadata}
              moves={reviewGraphMoves} current={currentNodeId} jump={goToNode}/>
            {!reviewAnalysis.isAnalyzing && !reviewAnalysis.isQueued &&
              <ReviewPractice gameId={game._id} side={gameReview.review.playerColor} allowSideChange
                count={gameReview.review.puzzleCount} onSaved={(side, count) => {
                  setPracticeFeedback(!count && side !== "study" ? "No qualifying missed moves found." : "");
                  void refreshReview();
                }} />}
            {practiceFeedback && !gameReview.review.puzzleCount && <p role="status">{practiceFeedback}</p>}
            <Link className="text-purple underline" href="/dashboard?days=90#reviews">Recent reviews · Last 90 days →</Link>
          </>}
          {(gameReview.needsAnalysis || gameReview.isReady) &&
            !reviewAnalysis.isAnalyzing && !reviewAnalysis.isQueued && (
              !nodes.root?.mainChildId ? <p className="py-5 text-muted">Play or import moves to start a review.</p> :
              <ReviewOptions key={game._id + (gameReview.review?.playerColor ?? "")}
                detectedSide={detectedSide}
                quotaReached={remainingReviews === 0}
                advancedLocked={access?.limited}
                savedSide={gameReview.review?.playerColor}
                savedDepth={gameReview.review?.depth}
                failedDepth={reviewAnalysis.job?.status === "failed" ? reviewAnalysis.job.depth : undefined}
                onStart={reviewAnalysis.startAnalysis} />
            )}
        </div>
      )}
    </>
  );

  if (mobile) {
    return (
      <MobileChessWorkspace
        game={chess}
        allowReview={!!game}
        showAnalysis={showAnalysis}
        title={title}
        focus={focus}
        onFlip={flipBoard}
        headerActions={
          <>
            {boardActions}
            {saveButton}
          </>
        }
        saveStatus={saveStatus}
        saveError={status === "error" || status === "conflict"}
        board={board}
        meter={meter}
        avatar={avatar}
        avatarToggle={avatarToggle}
        history={history}
        activeTab={activeTab}
        selectTab={setActiveTab}
      >
        {panel}
      </MobileChessWorkspace>
    );
  }

  return (
    <section
      data-focus={focus}
      className="cb-work flex w-full flex-col gap-3 xl:min-h-0 xl:flex-1"
    >
      {/* Compact single-row page header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
            {title}
          </h1>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {game && boardActions}
          {game && (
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
          )}
          {saveButton}
        </div>
      </header>

      {/* Main workspace */}
      <div
        data-left={prefs.left}
        style={{ "--panel-width": prefs.width + "px" } as React.CSSProperties}
        className="cb-grid grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-rows-1 xl:items-stretch"
      >
        <div className={frame.panel} data-analysis={isAnalysis}>
          <div className={frame.toolbar}>
            <span className={frame.turn}>
              <i data-side={turn} aria-hidden />
              {turn === "w" ? "White to move" : "Black to move"}
            </span>

            <div className={frame.controls}>
              {avatarToggle}
              <button
                type="button"
                onClick={flipBoard}
                title="Flip board"
                aria-label="Flip board"
              >
                <ArrowUpDown size={17} />
              </button>
              {isAnalysis && boardActions}
            </div>
          </div>

          <div className={frame.stage}>
            <div className={frame.layout}>
              <div className={frame.board}>{board}</div>
              {meter}
            </div>
          </div>
          {avatar}
        </div>

        {/* Right sidebar */}
        <aside aria-label="Chess workspace tools" className={`${sidebar.console} flex h-[min(82dvh,52rem)] min-h-0 min-w-0 w-full flex-col overflow-hidden xl:h-full`}>
          {/* Tabs */}
          <div className={sidebar.tabs} role="group" aria-label="Workspace tools">
            <SidebarTabButton
              active={activeTab === "analysis"}
              label="Analysis"
              icon={<ChartNoAxesCombined size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("analysis")}
            />

            <SidebarTabButton
              active={activeTab === "coach"}
              label="Coach"
              icon={<Cpu size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("coach")}
            />

            <SidebarTabButton
              active={activeTab === "explore"}
              label="Explore"
              icon={<Compass size={17} strokeWidth={1.8} />}
              onClick={() => setActiveTab("explore")}
            />

            {game && (
              <SidebarTabButton
                active={activeTab === "review"}
                label="Review"
                icon={<ClipboardCheck size={17} strokeWidth={1.8} />}
                onClick={() => setActiveTab("review")}
              />
            )}
          </div>

          {/* Active tab content */}
          <div ref={panelRef}
            className={`${sidebar.panel} min-h-0 min-w-0 overflow-x-hidden overflow-y-auto ${
              isHistoryCollapsed
                ? "flex-1"
                : activeTab === "analysis"
                  ? "max-h-[58%]"
                  : "flex-1"
            }`}
          >
            {panel}
          </div>

          {/* GAME HISTORY */}
          <div
            className={`${sidebar.history} flex flex-col ${
              isHistoryCollapsed
                ? "shrink-0"
                : activeTab === "analysis"
                  ? "min-h-40 flex-1"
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
              {history}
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

        const response = await api.get(`/api/games/${gameId}`);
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

        if (api.isAxiosError(err)) {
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
