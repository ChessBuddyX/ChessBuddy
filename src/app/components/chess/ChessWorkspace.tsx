
"use client";

import axios from "axios";
import { useEffect, useState } from "react";

import ChessBoard from "@/app/components/chess/ChessBoard";
import MoveHistory from "@/app/components/chess/MoveHistory";

import {
    useChessGame,
    type SavedGameData,
} from "@/app/hooks/chess/useChessGame";

import { useGameAutosave } from "@/app/hooks/chess/useGameAutosave";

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

function WorkspaceGame({ game }: WorkspaceGameProps) {
    const {
        fen,
        turn,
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

    const { status, retrySave, canRetry } = useGameAutosave({
        gameId: game._id,
        initialVersion: game.__v,
        nodes,
        currentNodeId,
        forwardNodeIds,
        title: game.title,
    });

    const saveStatus = {
        initializing: "Loading game...",
        saving: "Saving...",
        saved: "All changes saved",
        error: "Save failed",
        conflict: "Save conflict. Reload the latest game.",
    }[status];

    return (
        <section className="w-full">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                        {game.title}
                    </h1>

                    <p className="mt-2 text-sm text-muted">
                        Play chess and review your moves.
                    </p>
                </div>

                <div className="flex items-center gap-2 text-sm">
                    <span
                        className={`h-2 w-2 rounded-full ${
                            status === "saved"
                                ? "bg-green-500"
                                : status === "error" ||
                                    status === "conflict"
                                  ? "bg-red-500"
                                  : "bg-yellow-500"
                        }`}
                    />

                    <span className="text-muted">{saveStatus}</span>

                    {status === "error" && canRetry && (
                        <button
                            type="button"
                            onClick={retrySave}
                            className="cursor-pointer font-medium text-primary hover:underline"
                        >
                            Retry
                        </button>
                    )}
                </div>
            </div>

            <div className="grid min-h-0 grid-cols-1 gap-6 xl:h-[calc(100dvh-13rem)] xl:min-h-130 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 rounded-2xl border border-border bg-surface p-3 sm:p-5">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="font-semibold text-foreground">
                            Chessboard
                        </h2>

                        <span className="rounded-md bg-background px-3 py-1 text-xs text-muted">
                            {turn === "w" ? "White to move" : "Black to move"}
                        </span>
                    </div>

                    <ChessBoard
                        position={fen}
                        lastMove={currentNodeId ? nodes[currentNodeId].move : null}
                        onPieceDrop={handlePieceDrop}
                    />
                </div>

                <aside className="flex h-140 min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface xl:h-full">
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                        <h2 className="font-semibold text-foreground">
                            Game History
                        </h2>

                        <button
                            type="button"
                            onClick={resetGame}
                            className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-background hover:text-foreground"
                        >
                            Reset Position
                        </button>
                    </div>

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
                        openingName="Chessmind Analysis"
                        promoteVariation={promoteVariation}
                    />
                </aside>
            </div>
        </section>
    );
}

export default function ChessWorkspace({
    gameId,
}: ChessWorkspaceProps) {
    const [game, setGame] = useState<LoadedGame | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;

        async function fetchGame() {
            try {
                setLoading(true);
                setError(null);

                const response = await axios.get(
                    `/api/games/${gameId}`
                );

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
                    setError(
                        err.response?.data?.message ??
                            "Unable to load this game."
                    );
                } else {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Something went wrong."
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
