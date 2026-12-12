"use client";

import axios from "axios";
import { useEffect, useState } from "react";

import ChessBoard from "@/app/components/chess/ChessBoard";
import MoveHistory from "@/app/components/chess/MoveHistory";
import OpeningInfo from "./OpeningInfo";
import {
  useChessGame,
  type SavedGameData,
} from "@/app/hooks/chess/useChessGame";

import { useGameAutosave } from "@/app/hooks/chess/useGameAutosave";
import EngineLines from "./EngineLines";
import EvalBar from "./EvalBar";
import useChessEngine from "@/app/hooks/chess/useChessEngine";
import {
  useMoveClassification,
  type Classification,
} from "@/app/hooks/chess/useMoveClassification";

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

  const { positionEvaluation, possibleMate, topMoves } = useChessEngine({
    fen,
    turn,
  });

  const bestMove = topMoves[0]?.move;

  // Last move played
  const currentNode = nodes[currentNodeId];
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
              className={`h-2 w-2 rounded-full ${
                status === "saved"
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
                  lastMove={currentNodeId ? nodes[currentNodeId].move : null}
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

        <aside className="flex h-136 min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface sm:h-152 xl:h-full">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-semibold text-foreground">Analysis</h2>

              <button
                type="button"
                role="switch"
                aria-checked={showAnalysis}
                aria-label="Toggle engine analysis"
                title={showAnalysis ? "Hide analysis" : "Show analysis"}
                onClick={() => setShowAnalysis((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${
                  showAnalysis
                    ? "border-gold/60 bg-primary/20 shadow-[0_0_12px_color-mix(in_srgb,var(--gold)_25%,transparent)]"
                    : "border-border bg-background hover:border-purple/40"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block size-3.5 rounded-full transition-all duration-200 ${
                    showAnalysis
                      ? "translate-x-4.5 bg-gold shadow-[0_0_8px_var(--gold)]"
                      : "translate-x-0.5 bg-muted"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={resetGame}
              className="cursor-pointer rounded-md border border-transparent px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-border hover:bg-background hover:text-foreground"
            >
              Reset
            </button>
          </div>

  {/* Opening information */}
  <OpeningInfo opening={opening} />

          {showAnalysis && (
            <EngineLines
              lines={topMoves}
              className="shrink-0 border-b border-border bg-surface"
            />
          )}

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
        <p className="font-medium text-red-500">{error ?? "Game not found."}</p>
      </div>
    );
  }

  return <WorkspaceGame game={game} />;
}
