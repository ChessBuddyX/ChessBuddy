
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

interface GameSummary {
    id: string;
    title: string;
    currentNodeId: string;
    createdAt: string;
    updatedAt: string;
}

interface ApiGame {
    _id?: string;
    id?: string;
    title?: string;
    currentNodeId?: string;
    createdAt?: string;
    updatedAt?: string;
}
function extractGames(data: unknown): ApiGame[] {
    if (!data || typeof data !== "object") {
        return [];
    }

    const response = data as Record<string, unknown>;
    const nestedData = response.data;

    const candidates = [
        response.games,
        typeof nestedData === "object" && nestedData !== null
            ? (nestedData as Record<string, unknown>).games
            : undefined,
        nestedData,
    ];

    const games = candidates.find(Array.isArray);

    if (!Array.isArray(games)) {
        return [];
    }

    return games as ApiGame[];
}

function extractGame(data: unknown): ApiGame {
    if (!data || typeof data !== "object") {
        throw new Error("Invalid game response");
    }

    const response = data as Record<string, unknown>;

    const nestedData = response.data;

    const game =
        response.game ??
        (typeof nestedData === "object" && nestedData !== null
            ? (nestedData as Record<string, unknown>).game
            : undefined) ??
        nestedData ??
        response;

    if (!game || typeof game !== "object") {
        throw new Error("Game information was not returned");
    }

    return game as ApiGame;
}

function formatDate(date: string) {
    if (!date) return "Unknown date";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Unknown date";
    }

    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(parsedDate);
}

export default function GamesPage() {
    const router = useRouter();

    const [games, setGames] = useState<GameSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Fetch all games belonging to the authenticated user.
    const fetchGames = useCallback(async (isActive = () => true) => {
        try {
            if (isActive()) setError(null);

            const response = await axios.get("/api/games", {
                headers: {
                    "Cache-Control": "no-cache",
                },
                params: {
                    _: Date.now(),
                },
            });

            const data = response.data;
            const apiGames = extractGames(data);

            const normalizedGames = apiGames
                .map((game): GameSummary | null => {
                    const id = game._id ?? game.id;

                    if (!id) return null;

                    return {
                        id,
                        title: game.title || "Untitled game",
                        currentNodeId: game.currentNodeId || "root",
                        createdAt: game.createdAt || "",
                        updatedAt: game.updatedAt || "",
                    };
                })
                .filter(
                    (game): game is GameSummary => game !== null
                );

            if (isActive()) {
                setGames(normalizedGames);
            }
        } catch (error) {
            if (isActive()) {
                setError(
                    error instanceof Error
                        ? error.message
                        : "Unable to fetch games"
                );
            }
        } finally {
            if (isActive()) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        let active = true;

        const loadGames = async () => {
            try {
                await fetchGames();
            } finally {
                if (!active) return;
            }
        };

        void loadGames();

        return () => {
            active = false;
        };
    }, [fetchGames]);

    // Create a new database game.
    const handleCreateGame = async () => {
        try {
            setCreating(true);
            setError(null);

            const response = await axios.post("/api/games", {
                title: "Untitled game",
            });

            const data = response.data;
            const game = extractGame(data);

            const gameId = game._id ?? game.id;

            if (!gameId) {
                throw new Error(
                    "The server did not return the new game ID"
                );
            }

            // Open the newly created game.
            router.push(`/games/${gameId}`);
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to create game"
            );
        } finally {
            setCreating(false);
        }
    };

    // Delete a saved game.
    const handleDeleteGame = async (game: GameSummary) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${game.title}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        try {
            setDeletingId(game.id);
            setError(null);

            await axios.delete(`/api/games/${game.id}`);

            // Remove the deleted game from the UI immediately.
            setGames((previous) =>
                previous.filter((item) => item.id !== game.id)
            );
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to delete game"
            );
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">

            {/* Dashboard header */}
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                        My Games
                    </h1>

                    <p className="mt-2 text-sm text-muted">
                        Manage your saved chess games and analysis.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleCreateGame}
                    disabled={creating}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <span className="text-lg leading-none">+</span>
                    {creating ? "Creating..." : "New Game"}
                </button>
            </div>

            {/* Error message */}
            {error && (
                <div
                    role="alert"
                    className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500"
                >
                    <p>{error}</p>

                    <button
                        type="button"
                        onClick={() => void fetchGames()}
                        className="shrink-0 cursor-pointer font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Loading state */}
            {loading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((item) => (
                        <div
                            key={item}
                            className="h-44 animate-pulse rounded-2xl border border-border bg-surface"
                        />
                    ))}
                </div>
            ) : games.length === 0 ? (

                /* Empty state */
                <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
                    <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-purple-500/10 text-3xl">
                        ♟
                    </div>

                    <h2 className="text-lg font-semibold text-foreground">
                        No games yet
                    </h2>

                    <p className="mt-2 max-w-sm text-sm text-muted">
                        Create your first chess game to start playing
                        and saving your variations.
                    </p>

                    <button
                        type="button"
                        onClick={handleCreateGame}
                        disabled={creating}
                        className="mt-6 cursor-pointer rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-purple-700 disabled:opacity-60"
                    >
                        {creating ? "Creating..." : "Create your first game"}
                    </button>
                </div>

            ) : (

                /* Games list */
                <>
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="font-semibold text-foreground">
                            Saved games
                        </h2>

                        <span className="text-xs text-muted">
                            {games.length} {games.length === 1 ? "game" : "games"}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {games.map((game) => (
                            <article
                                key={game.id}
                                className="flex flex-col rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-purple-500/50"
                            >
                                <div className="mb-5 flex items-start justify-between gap-3">
                                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-2xl">
                                        ♟
                                    </div>

                                    <span className="rounded-md bg-background px-2.5 py-1 text-xs text-muted">
                                        {game.currentNodeId === "root"
                                            ? "Not started"
                                            : "In progress"}
                                    </span>
                                </div>

                                <h3 className="truncate font-semibold text-foreground">
                                    {game.title}
                                </h3>

                                <p className="mt-2 text-xs text-muted">
                                    Last updated
                                </p>

                                <p className="mt-1 text-sm text-muted">
                                    {formatDate(game.updatedAt)}
                                </p>

                                <div className="mt-6 flex items-center gap-2 border-t border-border pt-4">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.push(`/games/${game.id}`)
                                        }
                                        className="flex-1 cursor-pointer rounded-lg bg-purple-600 px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-purple-700"
                                    >
                                        Open Game
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            void handleDeleteGame(game)
                                        }
                                        disabled={deletingId === game.id}
                                        aria-label={`Delete ${game.title}`}
                                        title="Delete game"
                                        className="cursor-pointer rounded-lg border border-border px-3 py-2.5 text-sm text-red-500 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {deletingId === game.id
                                            ? "..."
                                            : "Delete"}
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                </>
            )}
        </main>
    );
}
