"use client";

import { useState } from "react";

import { useOpeningExplorer } from "@/app/hooks/openings/useOpeningExplorer";

import type { OpeningExplorerSource } from "@/types/opening-explorer";

interface OpeningExplorerProps {
  fen: string;
  onPlayMove: (uci: string) => void;
  className?: string;
}

function formatGames(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function percentage(value: number, total: number) {
  if (!total) return 0;

  return (value / total) * 100;
}

export default function OpeningExplorer({
  fen,
  onPlayMove,
  className = "",
}: OpeningExplorerProps) {
  const [source, setSource] = useState<OpeningExplorerSource>("lichess");

  const { data, status, error } = useOpeningExplorer(fen, source);

  const totalGames = data ? data.white + data.draws + data.black : 0;
  const whitePct = data ? percentage(data.white, totalGames) : 0;
  const drawPct = data ? percentage(data.draws, totalGames) : 0;
  const blackPct = data ? percentage(data.black, totalGames) : 0;

  return (
    <section
      aria-label="Opening Explorer"
      className={`flex flex-col bg-surface text-foreground ${className}`}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-border bg-background/40 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-purple shadow-[0_0_8px_var(--purple)]"
            />
            <h3 className="truncate text-sm font-semibold text-foreground">
              Opening Explorer
            </h3>
          </div>

          <p className="mt-0.5 text-[11px] text-muted">
            Explore popular continuations
          </p>
        </div>

        <div
          role="group"
          aria-label="Opening database source"
          className="inline-flex shrink-0 rounded-lg border border-border bg-background p-0.5"
        >
          <button
            type="button"
            onClick={() => setSource("lichess")}
            aria-pressed={source === "lichess"}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
              source === "lichess"
                ? "bg-primary text-primary-foreground shadow-[0_0_10px_color-mix(in_srgb,var(--gold)_20%,transparent)]"
                : "text-muted hover:text-foreground"
            }`}
          >
            Lichess
          </button>

          <button
            type="button"
            onClick={() => setSource("masters")}
            aria-pressed={source === "masters"}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
              source === "masters"
                ? "bg-primary text-primary-foreground shadow-[0_0_10px_color-mix(in_srgb,var(--gold)_20%,transparent)]"
                : "text-muted hover:text-foreground"
            }`}
          >
            Masters
          </button>
        </div>
      </header>

      <div className="space-y-4 p-4">
        {/* Loading */}
        {status === "loading" && (
          <div className="flex items-center justify-center gap-2.5 rounded-xl border border-border bg-background/45 py-6 text-xs text-muted">
            <span
              aria-hidden="true"
              className="size-2 animate-pulse rounded-full bg-purple shadow-[0_0_8px_var(--purple)]"
            />
            <span>Loading opening statistics...</span>
          </div>
        )}

        {/* Error */}
        {status === "error" && (
          <div
            role="alert"
            className="rounded-xl border border-gold/30 bg-surface-elevated px-3.5 py-3 text-xs text-gold-soft"
          >
            {error}
          </div>
        )}

        {/* Statistics */}
        {status === "success" && data && (
          <>
            {/* Position summary & overall W/D/L */}
            <div className="rounded-xl border border-border bg-background/45 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                    Games in this position
                  </p>

                  <p className="mt-1 font-mono text-xl font-bold text-gold-soft tabular-nums">
                    {formatGames(totalGames)}
                  </p>
                </div>

                {data.opening && (
                  <span
                    title={data.opening.name}
                    className="shrink-0 rounded-full border border-purple/30 bg-purple/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-purple"
                  >
                    {data.opening.eco}
                  </span>
                )}
              </div>

              <div className="mt-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                  <span className="font-semibold text-cream">
                    W {whitePct.toFixed(1)}%
                  </span>

                  <span className="text-muted">
                    D {drawPct.toFixed(1)}%
                  </span>

                  <span className="font-semibold text-purple">
                    B {blackPct.toFixed(1)}%
                  </span>
                </div>

                <div className="flex h-2.5 overflow-hidden rounded-full border border-border bg-background">
                  <div
                    className="bg-cream transition-all duration-300"
                    style={{ width: `${whitePct}%` }}
                  />

                  <div
                    className="bg-muted/55 transition-all duration-300"
                    style={{ width: `${drawPct}%` }}
                  />

                  <div
                    className="bg-background transition-all duration-300"
                    style={{ width: `${blackPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Moves */}
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-foreground">
                  Popular moves
                </h4>

                <span className="text-[11px] text-muted">
                  Click to play
                </span>
              </div>

              {data.moves.length === 0 ? (
                <div className="rounded-xl border border-border bg-background/40 px-4 py-5 text-center text-xs text-muted">
                  No opening statistics available.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {data.moves.map((move) => {
                    const games = move.white + move.draws + move.black;
                    const sharePct = percentage(games, totalGames);
                    const moveWhitePct = percentage(move.white, games);
                    const moveDrawPct = percentage(move.draws, games);
                    const moveBlackPct = percentage(move.black, games);

                    return (
                      <button
                        key={move.uci}
                        type="button"
                        onClick={() => onPlayMove(move.uci)}
                        className="group w-full cursor-pointer rounded-xl border border-border/75 bg-background/35 p-2.5 text-left transition-all hover:border-purple/40 hover:bg-surface-elevated/80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold text-cream transition-colors group-hover:text-gold">
                            {move.san}
                          </span>

                          <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                            <span className="text-muted">
                              {formatGames(games)} games
                            </span>
                            <span className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-purple">
                              {sharePct.toFixed(0)}%
                            </span>
                          </div>
                        </div>

                        <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full border border-border/80 bg-background">
                          <div
                            className="bg-cream"
                            style={{ width: `${moveWhitePct}%` }}
                          />

                          <div
                            className="bg-muted/55"
                            style={{ width: `${moveDrawPct}%` }}
                          />

                          <div
                            className="bg-background"
                            style={{ width: `${moveBlackPct}%` }}
                          />
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px]">
                          <span className="shrink-0 font-mono text-muted tabular-nums">
                            Avg. {move.averageRating || "—"}
                          </span>

                          {move.opening && (
                            <span
                              title={move.opening.name}
                              className="min-w-0 truncate text-purple/85"
                            >
                              {move.opening.name}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <footer className="border-t border-border bg-background/35 px-4 py-2">
        <p className="text-[10px] text-muted">
          Statistics provided by Lichess Opening Explorer.
        </p>
      </footer>
    </section>
  );
}
