
"use client";

import axios from "axios";
import { useEffect, useState } from "react";

import ChessBoard from "@/app/components/chess/ChessBoard";
import MoveHistory from "@/app/components/chess/MoveHistory";
import {
  useChessGame,
  type SavedGameData,
} from "@/app/hooks/chess/useChessGame";
import OpeningExplorer from "../opening/OpeningExplorer";
import OpeningInfo from "../opening/OpeningInfo";

import useChessEngine from "@/app/hooks/chess/useChessEngine";
import { useGameAutosave } from "@/app/hooks/chess/useGameAutosave";
import {
  useMoveClassification,
  type Classification,
} from "@/app/hooks/chess/useMoveClassification";
import EngineLines from "../Engine/EngineLines";
import EvalBar from "../Engine/EvalBar";

import type { MoveExplanation } from "@/backend/ai/moveExplanation-validation";
import requestMoveExplanation from "@/backend/ai/requestMoveExplanation";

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

const ACCURACY_LABELS: Record<Classification, "Brilliant" | "Great" | "Best" | "Good" | "Inaccuracy" | "Mistake" | "Blunder"> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};
interface CollapsibleSectionProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

function CollapsibleSection({
  title,
  children,
  defaultOpen = true,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="shrink-0 border-b border-border">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-background/60"
      >
        <span className="text-sm font-semibold text-foreground">
          {title}
        </span>

        <span
          className={`text-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""
            }`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {isOpen && <div>{children}</div>}
    </section>
  );
}

function WorkspaceGame({ game }: WorkspaceGameProps) {
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">(
    "white",
  );
  const [showAnalysis, setShowAnalysis] = useState(false);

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

    resetGame,
    promoteVariation,
  } = useChessGame(game);

  const { status, saveNow, retrySave, canRetry } = useGameAutosave({
    gameId: game._id,
    initialVersion: game.__v,
    nodes,
    currentNodeId,
    forwardNodeIds,
    title: game.title,
    autoSave: false,
  });

  const {
    positionEvaluation,
    possibleMate,
    topMoves,
    depth,
    bestLine,
  } = useChessEngine({
    fen,
    turn,
  });

  // AI explanation state
  const [explanationState, setExplanationState] = useState<{
    nodeId: string;
    explanation: MoveExplanation | null;
    error: string | null;
  } | null>(null);
  const explanation =
    explanationState?.nodeId === currentNodeId
      ? explanationState.explanation
      : null;
  const explanationError =
    explanationState?.nodeId === currentNodeId
      ? explanationState.error
      : null;
  const [explaining, setExplaining] = useState(false);

  const bestMove = topMoves[0]?.move;

  // Find the position before the selected move.
  const parentNode = currentNode.parentId
    ? nodes[currentNode.parentId]
    : null;

  // Prepare current Stockfish analysis.
  const engineAnalysis = {
    fen,
    positionEvaluation,
    possibleMate,
    depth,
    bestLine,
    topMoves,
  };

  // Request AI explanation.
  const handleExplainMove = async () => {
    if (!parentNode || !currentNode.move) return;

    try {
      setExplaining(true);
      setExplanationState({
        nodeId: currentNodeId,
        explanation: null,
        error: null,
      });

      const result = await requestMoveExplanation({
        node: currentNode,
        parentNode,
        analysis: engineAnalysis,
      });

      setExplanationState({
        nodeId: currentNodeId,
        explanation: result,
        error: null,
      });
    } catch (error) {
      setExplanationState({
        nodeId: currentNodeId,
        explanation: null,
        error:
          error instanceof Error
            ? error.message
            : "Unable to generate the explanation.",
      });
    } finally {
      setExplaining(false);
    }
  };

  // Last move played
  const lastMove = currentNode?.move;

  const previousFen = lastMove?.before;

  const playedMove = lastMove
    ? `${lastMove.from}${lastMove.to}${lastMove.promotion ?? ""}`
    : "";

  const moverColor = lastMove?.color;

  // Analyse the position BEFORE the played move
  // This must be a separate engine instance.
  const classificationEngine = useChessEngine({
    fen: previousFen ?? fen,
    turn: moverColor ?? turn,
  });

  // Convert engine results into the format expected by the classifier
  const classificationMoves = classificationEngine.topMoves.map((move) => ({
    uci: move.move,
    score: move.evaluation * 100,
    mate: move.mate ?? null,
    pv: move.pv.split(" "),
  }));

  // Classify the played move
  const moveAccuracy = useMoveClassification({
    fen: previousFen ?? fen,
    playedMove,
    color: moverColor ?? turn,
    moves: classificationMoves,
    beforeEvaluation: classificationEngine.positionEvaluation * 100,
  });
  const chessMoveAccuracy = moveAccuracy
    ? ACCURACY_LABELS[moveAccuracy]
    : undefined;

  const saveStatus = {
    initializing: "Loading game...",
    unsaved: "Unsaved changes",
    saving: "Saving...",
    saved: "All changes saved",
    error: "Save failed",
    conflict: "Save conflict. Reload the latest game.",
  }[status];

  const canSave = status === "unsaved" || status === "error";

  return (
    <section className="w-full">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-foreground sm:text-3xl">
            {game.title}
          </h1>

          <p className="mt-1 text-sm text-muted">
            Play chess and review your moves.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm">
            <span
              className={`h-2 w-2 rounded-full ${status === "saved"
                  ? "bg-green-500"
                  : status === "error" || status === "conflict"
                    ? "bg-red-500"
                    : "bg-yellow-500"
                }`}
            />

            <span className="text-muted">{saveStatus}</span>
          </div>

          {status === "error" && canRetry ? (
            <button
              type="button"
              onClick={retrySave}
              className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Retry Save
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void saveNow()}
              disabled={!canSave}
              className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === "saving" ? "Saving..." : "Save Game"}
            </button>
          )}
        </div>
      </div>

      <div className="grid min-h-0 grid-cols-1 gap-5 xl:h-[calc(100dvh-11.5rem)] xl:min-h-140 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-6">
        {/* Chess board */}
        <div className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-3.5 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
            <span className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted">
              {turn === "w" ? "White to move" : "Black to move"}
            </span>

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
              ⇅
            </button>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="mx-auto flex w-full max-w-2xl items-stretch gap-2.5 sm:gap-3.5 xl:max-w-[min(42rem,calc(100dvh-14rem))]">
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
        </div>

        {/* Analysis sidebar */}
        <aside className="flex h-[min(80dvh,48rem)] min-h-0 min-w-0 flex-col rounded-2xl border border-border bg-surface xl:h-full">

          {/* Sidebar header */}
          <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between border-b border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-semibold text-foreground">Analysis</h2>

              <button
                type="button"
                role="switch"
                aria-checked={showAnalysis}
                aria-label="Toggle engine analysis"
                title={showAnalysis ? "Hide analysis" : "Show analysis"}
                onClick={() => setShowAnalysis((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${showAnalysis
                    ? "border-gold/60 bg-primary/20 shadow-[0_0_12px_color-mix(in_srgb,var(--gold)_25%,transparent)]"
                    : "border-border bg-background hover:border-purple/40"
                  }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block size-3.5 rounded-full transition-all duration-200 ${showAnalysis
                      ? "translate-x-4.5 bg-gold shadow-[0_0_8px_var(--gold)]"
                      : "translate-x-0.5 bg-muted"
                    }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={resetGame}
              className="cursor-pointer rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-background hover:text-foreground"
            >
              Reset
            </button>
          </div>

          {/* Everything below this point scrolls */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">

            {/* Opening information */}
            <CollapsibleSection title="Opening Information">
              <div className="px-4 pb-4">
                <OpeningInfo opening={opening} />
              </div>
            </CollapsibleSection>

            {/* Opening explorer */}
            <CollapsibleSection title="Opening Explorer">
              <div className="px-4 pb-4">
                <OpeningExplorer
                  fen={fen}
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
            </CollapsibleSection>

            {/* Engine lines */}
            <CollapsibleSection title="Engine Suggestions">
              <div className="px-4 pb-4">
                <EngineLines
                  lines={topMoves}
                  className="border-0 bg-transparent"
                />
              </div>
            </CollapsibleSection>

            {/* AI explanation */}
            <CollapsibleSection title="AI Move Explanation" defaultOpen={true}>
              <div className="space-y-3 p-4">

                <p className="text-xs leading-relaxed text-muted">
                  Understand why the selected move was good or bad.
                </p>

                <button
                  type="button"
                  onClick={handleExplainMove}
                  disabled={
                    !parentNode ||
                    !currentNode.move ||
                    explaining ||
                    depth < 10 ||
                    !topMoves.some((line) => line.multipv === 1)
                  }
                  className="w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {explaining ? "Analyzing move..." : "Explain Selected Move"}
                </button>

                {!currentNode.move && (
                  <p className="text-xs text-muted">
                    Select a move from the game history first.
                  </p>
                )}

                {explaining && (
                  <p className="text-sm text-muted">
                    Your AI chess coach is analyzing this move...
                  </p>
                )}

                {explanationError && (
                  <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-500">
                    {explanationError}
                  </p>
                )}

                {explanation && (
                  <div className="space-y-4 border-t border-border pt-4">
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gold">
                        Move insight
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        {explanation.verdict}
                      </p>
                    </div>

                    {explanation.points.map((point, index) => (
                      <div key={`${point.category}-${index}`}>
                        <h4 className="mb-1 text-sm font-semibold text-foreground">
                          {point.title}
                        </h4>
                        <p className="text-sm leading-relaxed text-muted">
                          {point.explanation}
                        </p>
                      </div>
                    ))}

                    <div>
                      <h4 className="mb-1 text-sm font-semibold text-foreground">
                        Long-term impact
                      </h4>
                      <p className="text-sm leading-relaxed text-muted">
                        {explanation.longTermImpact}
                      </p>
                    </div>

                    <div>
                      <h4 className="mb-1 text-sm font-semibold text-foreground">
                        Opponent&apos;s response
                      </h4>
                      <p className="text-sm leading-relaxed text-muted">
                        {explanation.opponentResponse}
                      </p>
                    </div>

                    <div className="rounded-lg bg-background p-3">
                      <h4 className="mb-1 text-sm font-semibold text-gold">
                        Learning takeaway
                      </h4>
                      <p className="text-sm leading-relaxed text-muted">
                        {explanation.takeaway}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleExplainMove}
                      disabled={explaining}
                      className="w-full rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted transition-colors hover:bg-background hover:text-foreground disabled:opacity-50"
                    >
                      Regenerate explanation
                    </button>
                  </div>
                )}
              </div>
            </CollapsibleSection>

            {/* Game history */}
            <CollapsibleSection title="Game History">
              <div className="h-[min(55dvh,34rem)] min-h-75 overflow-hidden">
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
                  openingName="Game History"
                  promoteVariation={promoteVariation}
                />
              </div>
            </CollapsibleSection>

          </div>
        </aside>
      </div>
    </section>
  );
}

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
      <div className="py-20 text-center text-muted">
        Loading your chess game...
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center">
        <p className="font-medium text-red-500">
          {error ?? "Game not found."}
        </p>
      </div>
    );
  }

  return <WorkspaceGame game={game} />;
}
