
"use client";

import { useState } from "react";

import { useOpeningExplorer } from "@/app/hooks/openings/useOpeningExplorer";

import type { OpeningExplorerSource } from "@/types/opening-explorer";

interface OpeningExplorerProps {
  fen: string;
  onPlayMove: (uci: string) => void;
}

function formatGames(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export default function OpeningExplorer({
  fen,
  onPlayMove,
}: OpeningExplorerProps) {
  const [source, setSource] =
    useState<OpeningExplorerSource>("lichess");

  const { data, status, error } = useOpeningExplorer(
    fen,
    source,
  );

  const totalGames = data
    ? data.white + data.draws + data.black
    : 0;

  function percentage(value: number, total: number) {
    if (!total) return 0;

    return (value / total) * 100;
  }

  return (
    <section className="mx-3 mb-3 overflow-hidden rounded-xl border border-white/10 bg-[#151020]">

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 p-3">

        <div>
          <h3 className="text-sm font-semibold text-[#f7f0e5]">
            Opening Explorer
          </h3>

          <p className="mt-0.5 text-[10px] text-[#aaa1b5]">
            Explore popular continuations
          </p>
        </div>

        <div className="flex rounded-lg bg-black/30 p-1">

          <button
            type="button"
            onClick={() => setSource("lichess")}
            className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
              source === "lichess"
                ? "bg-[#b99bff] text-[#090710]"
                : "text-[#aaa1b5] hover:text-white"
            }`}
          >
            Lichess
          </button>

          <button
            type="button"
            onClick={() => setSource("masters")}
            className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
              source === "masters"
                ? "bg-[#b99bff] text-[#090710]"
                : "text-[#aaa1b5] hover:text-white"
            }`}
          >
            Masters
          </button>

        </div>
      </div>

      <div className="p-3">

        {/* Loading */}
        {status === "loading" && (
          <p className="py-4 text-center text-xs text-[#aaa1b5]">
            Loading opening statistics...
          </p>
        )}

        {/* Error */}
        {status === "error" && (
          <div className="rounded-lg bg-red-500/10 p-3">
            <p className="text-xs text-red-400">
              {error}
            </p>
          </div>
        )}

        {/* Statistics */}
        {status === "success" && data && (
          <>

            <div className="mb-3">
              <p className="text-[10px] uppercase tracking-wider text-[#aaa1b5]">
                Games in this position
              </p>

              <p className="mt-1 text-xl font-bold text-[#f7f0e5]">
                {formatGames(totalGames)}
              </p>
            </div>

            {/* Overall W/D/L */}
            <div className="mb-4">

              <div className="mb-1 flex justify-between text-[10px]">
                <span className="text-green-400">
                  White {percentage(data.white, totalGames).toFixed(1)}%
                </span>

                <span className="text-[#aaa1b5]">
                  Draws {percentage(data.draws, totalGames).toFixed(1)}%
                </span>

                <span className="text-red-400">
                  Black {percentage(data.black, totalGames).toFixed(1)}%
                </span>
              </div>

              <div className="flex h-2 overflow-hidden rounded-full bg-white/10">

                <div
                  className="bg-green-500"
                  style={{
                    width: `${percentage(data.white, totalGames)}%`,
                  }}
                />

                <div
                  className="bg-gray-400"
                  style={{
                    width: `${percentage(data.draws, totalGames)}%`,
                  }}
                />

                <div
                  className="bg-red-500"
                  style={{
                    width: `${percentage(data.black, totalGames)}%`,
                  }}
                />

              </div>
            </div>

            {/* Moves */}
            <div className="border-t border-white/10 pt-3">

              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#f7f0e5]">
                  Popular moves
                </h4>

                <span className="text-[10px] text-[#aaa1b5]">
                  Select to play
                </span>
              </div>

              {data.moves.length === 0 ? (
                <p className="py-3 text-center text-xs text-[#aaa1b5]">
                  No opening statistics available.
                </p>
              ) : (
                <div className="space-y-1">

                  {data.moves.map((move) => {
                    const games =
                      move.white + move.draws + move.black;

                    return (
                      <button
                        key={move.uci}
                        type="button"
                        onClick={() => onPlayMove(move.uci)}
                        className="w-full rounded-lg p-2 text-left transition-colors hover:bg-white/5"
                      >

                        <div className="flex items-center justify-between gap-2">

                          <span className="text-sm font-semibold text-[#f7f0e5]">
                            {move.san}
                          </span>

                          <span className="text-[10px] text-[#aaa1b5]">
                            {formatGames(games)} games
                          </span>

                        </div>

                        <div className="mt-1 flex h-1 overflow-hidden rounded-full bg-white/10">

                          <div
                            className="bg-green-500"
                            style={{
                              width: `${percentage(move.white, games)}%`,
                            }}
                          />

                          <div
                            className="bg-gray-400"
                            style={{
                              width: `${percentage(move.draws, games)}%`,
                            }}
                          />

                          <div
                            className="bg-red-500"
                            style={{
                              width: `${percentage(move.black, games)}%`,
                            }}
                          />

                        </div>

                        <div className="mt-1 flex justify-between text-[9px] text-[#aaa1b5]">

                          <span>
                            Avg. rating: {move.averageRating || "—"}
                          </span>

                          {move.opening && (
                            <span className="truncate">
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

      <div className="border-t border-white/10 px-3 py-2">
        <p className="text-[9px] text-[#aaa1b5]">
          Statistics provided by Lichess Opening Explorer.
        </p>
      </div>

    </section>
  );
}
