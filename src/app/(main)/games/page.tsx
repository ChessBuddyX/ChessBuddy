"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useAppRouter } from "@/app/useAppRouter";
import { ArrowRight, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/app/apiClient";
import { GuestGames } from "@/app/components/guest/GuestPages";
import PgnTextImport from "@/app/components/chess/PgnTextImport";
import ChessComImport from "@/app/components/chess/ChessComImport";
import { gameDeleted, onGameDeleted } from "@/app/gameDeletion";
import { detectSide, useChessComName } from "@/app/chessProfiles";
import type { GameSource } from "@/types/chess/game";
import DeleteGameDialog from "./DeleteGameDialog";

interface ImportInfo {
  metadata?: { white?: string; black?: string };
  source?: GameSource;
  playerColor?: "white" | "black";
  playedAt?: string;
  timeClass?: string;
}

interface GameSummary extends ImportInfo {
  id: string;
  title: string;
  currentNodeId: string;
  createdAt: string;
  updatedAt: string;
}

interface ApiGame extends ImportInfo {
  _id?: string;
  id?: string;
  title?: string;
  currentNodeId?: string;
  createdAt?: string;
  updatedAt?: string;
}

function extractGames(data: unknown): ApiGame[] {
  if (!data || typeof data !== "object") return [];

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

  return Array.isArray(games) ? (games as ApiGame[]) : [];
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
  return <GuestGames><Library /></GuestGames>;
}

function Library() {
  const router = useAppRouter();
  const profileName = useChessComName();

  const [savedGames, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [opening, startTransition] = useTransition();
  const creating = saving || opening;
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pendingDeletes, setPendingDeletes] = useState<ReadonlySet<string>>(() => new Set());
  const confirmedDeletes = useRef(new Set<string>());
  const [error, setError] = useState<string | null>(null);

  // Rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);

  // Fetch all games belonging to the authenticated user.
  const fetchGames = useCallback(async (isActive: () => boolean = () => true) => {
    try {
      const response = await api.get("/api/games", {
        headers: {
          "Cache-Control": "no-cache",
        },
      });

      const apiGames = extractGames(response.data);

      const normalizedGames = apiGames
        .map((game): GameSummary | null => {
          const id = game._id ?? game.id;

          if (!id) return null;

          return {
            id,
            title: game.title || "Untitled game",
            source: game.source,
            playerColor: game.playerColor,
            metadata: game.metadata,
            playedAt: game.playedAt,
            timeClass: game.timeClass,
            currentNodeId: game.currentNodeId || "root",
            createdAt: game.createdAt || "",
            updatedAt: game.updatedAt || "",
          };
        })
        .filter((game): game is GameSummary => game !== null);

      if (isActive()) {
        setError(null);
        // A refresh started before a confirmed deletion may still include that game.
        setGames(normalizedGames.filter(game => !confirmedDeletes.current.has(game.id)));
      }
    } catch (error) {
      if (isActive()) {
        setError(
          error instanceof Error ? error.message : "Unable to fetch games",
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

    queueMicrotask(() => {
      if (active) void fetchGames(() => active);
    });

    return () => {
      active = false;
    };
  }, [fetchGames]);

  // Create a new database game.
  const handleCreateGame = async () => {
    if (creating) return;
    try {
      setSaving(true);
      setError(null);

      const response = await api.post("/api/games", {
        title: "Untitled game",
      });

      const game = extractGame(response.data);
      const gameId = game._id ?? game.id;

      if (!gameId) {
        throw new Error("The server did not return the new game ID");
      }

      startTransition(() => router.push(`/games/${gameId}`));
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to create game",
      );
    } finally {
      setSaving(false);
    }
  };

  // Start editing a game's title.
  const handleStartRename = (game: GameSummary) => {
    setEditingId(game.id);
    setEditingTitle(game.title);
    setRenameError(null);
  };

  // Cancel title editing.
  const handleCancelRename = () => {
    if (renamingId) return;

    setEditingId(null);
    setEditingTitle("");
    setRenameError(null);
  };

  // Save the new title.
  const handleRenameGame = async (game: GameSummary) => {
    if (renamingId) return;
    const title = editingTitle.trim();

    if (!title) {
      setRenameError("Game name cannot be empty.");
      return;
    }

    if (title.length > 100) {
      setRenameError("Game name cannot exceed 100 characters.");
      return;
    }

    if (title === game.title) {
      handleCancelRename();
      return;
    }

    try {
      setRenamingId(game.id);
      setRenameError(null);

      const response = await api.patch(`/api/games/${game.id}/rename`, {
        title,
      });

      const updatedGame = extractGame(response.data);

      const savedTitle = updatedGame.title || title;

      setGames((previous) =>
        previous.map((item) =>
          item.id === game.id ? { ...item, title: savedTitle } : item,
        ),
      );

      setEditingId(null);
      setEditingTitle("");
    } catch (error) {
      setRenameError(
        api.isAxiosError(error)
          ? error.response?.data?.message || "Unable to rename game."
          : error instanceof Error
            ? error.message
            : "Unable to rename game.",
      );
    } finally {
      setRenamingId(null);
    }
  };

  useEffect(() => onGameDeleted(id => {
    confirmedDeletes.current.add(id);
    setGames(previous => previous.filter(item => item.id !== id));
    setDeleteId(current => current === id ? null : current);
  }), []);

  // Hide pending games without overwriting concurrent renames, imports or other deletions.
  const games = savedGames.filter(game => !pendingDeletes.has(game.id));
  const deleteTarget = games.find(game => game.id === deleteId);

  const handleDeleteGame = async (game: GameSummary) => {
    const { id, title } = game;
    setDeleteId(null);
    if (pendingDeletes.has(id) || confirmedDeletes.current.has(id)) return;
    setPendingDeletes(previous => new Set(previous).add(id));
    try {
      const { data } = await api.delete<{ success: boolean }>(`/api/games/${id}`);
      if (data?.success !== true) throw new Error("Deletion was not confirmed");
      gameDeleted(id);
    } catch {
      if (!confirmedDeletes.current.has(id)) {
        toast.error(`Couldn’t delete “${title}”. It’s back in My Games. Please try again.`);
      }
    } finally {
      setPendingDeletes(previous => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
    }
  };

  const latest = games[0];
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
      {deleteTarget && <DeleteGameDialog title={deleteTarget.title}
        cancel={() => setDeleteId(null)} confirm={() => handleDeleteGame(deleteTarget)} />}
      {/* Dashboard header */}
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:mb-5 sm:gap-y-2">
        <h1 className="text-xl font-bold text-foreground sm:text-3xl">
          My Games
        </h1>

        <p className="hidden text-sm text-muted sm:block">
          Continue a game, start a new board or import games.
        </p>

        <button
          type="button"
          onClick={handleCreateGame}
          disabled={creating}
          className="inline-flex cursor-pointer items-center justify-center justify-self-end max-sm:gap-1 max-sm:rounded-lg max-sm:py-2.5 max-sm:text-xs gap-2 rounded-xl bg-primary px-3 py-3 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:px-5"
        >
          <span className="text-lg leading-none">+</span>
          {creating ? "Creating..." : "New Game"}
        </button>
      </div>
      <div className="mb-4 grid grid-cols-[1.25fr_1fr] gap-2 sm:mb-6 sm:grid-cols-2 sm:gap-3">
        <ChessComImport onImported={fetchGames} />
        <PgnTextImport />
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <p>{error}</p>

          <button
            type="button"
            disabled={loading}
            onClick={() => { setLoading(true); void fetchGames(); }}
            className="shrink-0 cursor-pointer font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && latest && (
        <section className="mb-10 flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-3 sm:mb-6 sm:gap-5 sm:p-5">
          <div className="min-w-0">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-purple">
              Last updated
            </h2>
            <p className="mt-1 truncate text-sm sm:text-lg font-semibold" title={latest.title}>
              {latest.title}
            </p>
          </div>
          <Link
            href={`/games/${latest.id}`}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold text-gold hover:underline"
          >
            <span>Resume<span className="hidden sm:inline"> game</span></span> <ArrowRight size={16} />
          </Link>
        </section>
      )}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-3xl text-primary">
            ♟
          </div>

          <h2 className="text-lg font-semibold text-foreground">
            No games yet
          </h2>

          <p className="mt-2 max-w-sm text-sm text-muted">
            Create your first chess game to start playing and saving your
            variations.
          </p>

          <button
            type="button"
            onClick={handleCreateGame}
            disabled={creating}
            className="mt-6 cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? "Creating..." : "Create your first game"}
          </button>
        </div>
      ) : (
        /* Games list */
        <>
          <div className="mb-2 flex items-center justify-between sm:mb-4">
            <h2 className="font-semibold text-foreground">Saved games</h2>

            <span className="text-xs text-muted">
              {games.length} {games.length === 1 ? "game" : "games"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((game) => {
              const isEditing = editingId === game.id;
              const side = detectSide(game, profileName);
              const isRenaming = renamingId === game.id;

              return (
                <article
                  key={game.id}
                  className="flex min-w-0 flex-col rounded-xl border border-border bg-surface p-3 sm:rounded-2xl sm:p-5 transition-colors hover:border-primary/50"
                >
                  <div className={`mb-5 flex items-start justify-between gap-3 ${game.source === "chesscom" ? "max-sm:hidden" : "max-sm:mb-1"}`}>
                    <div className="hidden size-11 shrink-0 sm:flex items-center justify-center rounded-xl bg-primary/10 text-2xl text-primary">
                      ♟
                    </div>

                    <span className="rounded-md bg-background px-2.5 py-1 text-xs text-muted">
                      {game.source === "bot" ? "Completed" : game.source === "chesscom" ? "Imported" : game.currentNodeId === "root"
                        ? "Not started"
                        : "In progress"}
                    </span>
                  </div>

                  {/* Game title and pencil action */}
                  {isEditing ? (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void handleRenameGame(game);
                      }}
                    >
                      <label
                        htmlFor={`game-title-${game.id}`}
                        className="sr-only"
                      >
                        Game name
                      </label>

                      <input
                        id={`game-title-${game.id}`}
                        autoFocus
                        maxLength={100}
                        value={editingTitle}
                        onChange={(event) =>
                          setEditingTitle(event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            handleCancelRename();
                          }
                        }}
                        disabled={isRenaming}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none focus:border-primary disabled:opacity-60"
                        placeholder="Enter game name"
                      />

                      {renameError && (
                        <p
                          role="alert"
                          className="mt-2 text-xs text-destructive"
                        >
                          {renameError}
                        </p>
                      )}

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isRenaming}
                          className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isRenaming ? "Saving..." : "Save"}
                        </button>

                        <button
                          type="button"
                          onClick={handleCancelRename}
                          disabled={isRenaming}
                          className="cursor-pointer rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-background disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="group flex min-w-0 items-center gap-2">
                      <h3 className="min-w-0 flex-1 truncate font-semibold text-foreground max-sm:text-sm">
                        {game.title}
                      </h3>

                      <button
                        type="button"
                        onClick={() => handleStartRename(game)}
                        aria-label={`Rename ${game.title}`}
                        title="Rename game"
                        className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted opacity-100 transition-colors hover:bg-primary/10 hover:text-primary pointer-fine:sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                        </svg>
                      </button>
                    </div>
                  )}

                  {(game.source === "chesscom" || game.source === "bot") && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs sm:mt-2">
                      <span className="rounded-md bg-purple/10 px-2 py-1 font-semibold text-purple">{game.source === "bot" ? "Computer" : "Chess.com"}</span>
                      <span className="capitalize text-muted">{game.timeClass}{side && " · " + side}</span>
                    </div>
                  )}
                  <p className="mt-1.5 text-xs text-muted sm:mt-2 sm:text-sm">
                    <span className="text-xs sm:mb-1 sm:block">{game.playedAt ? "Played" : "Last updated"}</span>{" "}
                    {formatDate(game.playedAt ?? game.updatedAt)}
                  </p>

                  <div className="mt-3 flex items-center gap-2 sm:mt-6 sm:border-t sm:border-border sm:pt-4 max-sm:[&>button]:py-2 max-sm:[&>button]:text-xs">
                    <button
                      type="button"
                      onClick={() => router.push(`/games/${game.id}`)}
                      disabled={isEditing}
                      className="flex-1 cursor-pointer rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Open Game
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteId(game.id)}
                      disabled={isEditing}
                      aria-haspopup="dialog"
                      aria-label={`Delete ${game.title}`}
                      title="Delete game"
                      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-border text-muted transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
