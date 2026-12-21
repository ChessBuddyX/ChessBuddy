
"use client";

import {
  Check,
  Crown,
  House,
  LoaderCircle,
  Lock,
  Sparkles,
  Star,
} from "lucide-react";

import { useEffect, useRef } from "react";

import PuzzleHouse from "./PuzzleHouse";

import type { VillagePuzzle } from "@/types/puzzle";

interface PracticeVillageProps {
  puzzles: VillagePuzzle[];
  batchNumber: number;
  loading: boolean;
  error: string | null;
  onSelect: (entry: VillagePuzzle) => void;
  onRetry: () => void;
}

export default function PracticeVillage({
  puzzles,
  batchNumber,
  loading,
  error,
  onSelect,
  onRetry,
}: PracticeVillageProps) {
  const villageScrollRef = useRef<HTMLDivElement>(null);
  const currentHouseRef = useRef<HTMLDivElement>(null);

  const completedCount = puzzles.filter(
    (entry) => entry.status === "completed",
  ).length;

  const currentEntry = puzzles.find(
    (entry) => entry.status === "unlocked",
  );

  // If every house is completed, position the view at the last house.
  const scrollTargetId =
    currentEntry?.puzzleId ??
    puzzles[puzzles.length - 1]?.puzzleId ??
    null;

  const progress = puzzles.length
    ? (completedCount / puzzles.length) * 100
    : 0;

  const worldHeight = Math.max(
    puzzles.length * 205 + 150,
    600,
  );

  // Build the road from the bottom towards the top.
  const roadPath = [
    `M260 ${worldHeight - 35}`,

    ...puzzles.map((_, index) => {
      const y = worldHeight - 135 - index * 205;

      const x = index % 2 === 0 ? 115 : 405;

      const previousX =
        index === 0
          ? 260
          : (index - 1) % 2 === 0
            ? 115
            : 405;

      return `C ${previousX} ${y + 90}, ${x} ${y + 90}, ${x} ${y}`;
    }),

    "C 260 90, 260 65, 260 35",
  ].join(" ");

  // Automatically scroll to the current progression point.
  useEffect(() => {
    if (
      loading ||
      error ||
      !scrollTargetId ||
      !currentHouseRef.current ||
      !villageScrollRef.current
    ) {
      return;
    }

    currentHouseRef.current.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [loading, error, scrollTargetId]);

  return (
    <div className="flex min-h-168 flex-col rounded-2xl border border-white/8 bg-[#100b19] shadow-2xl shadow-black/20 lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-white/8 px-4 py-3 sm:px-5">
        <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-1.5 text-amber-300">
              <Sparkles size={12} />

              <span className="text-[9px] font-bold uppercase tracking-[0.2em]">
                ChessBuddy Adventure
              </span>
            </div>

            <h2 className="text-lg font-bold tracking-tight text-[#f7f0e5] sm:text-xl">
              Puzzle Village
            </h2>

            <p className="mt-0.5 text-[10px] text-white/45 sm:text-xs">
              Complete all 10 houses to finish this adventure.
            </p>
          </div>

          <div className="shrink-0 rounded-xl border border-white/10 bg-white/4 px-3 py-2">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/40">
              Batch {batchNumber || 1}
            </p>

            <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-300">
              {completedCount}
              <span className="text-xs font-medium text-white/35">
                {" "}/ 10
              </span>
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-linear-to-r from-[#9870d1] via-[#c0a0ff] to-[#facc15] transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-1 flex justify-between text-[8px] text-white/35">
          <span>{completedCount} houses completed</span>
          <span>{Math.round(progress)}%</span>
        </div>
      </div>

      {/* Village map */}
      <div
        ref={villageScrollRef}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-6 sm:px-6"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, #39264c 0%, #21162f 35%, #151020 75%, #100b19 100%)",
        }}
      >
        {loading ? (
          <div className="flex min-h-80 items-center justify-center">
            <LoaderCircle
              className="animate-spin text-amber-300"
              size={30}
            />
          </div>
        ) : error ? (
          <div className="flex min-h-80 flex-col items-center justify-center text-center">
            <House size={32} className="text-purple-300" />

            <p className="mt-3 text-xs text-red-400">
              {error}
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-xl border border-white/10 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Try again
            </button>
          </div>
        ) : puzzles.length === 0 ? (
          <div className="flex min-h-80 flex-col items-center justify-center text-center">
            <div className="rounded-2xl border border-purple-300/20 bg-purple-300/8 p-4">
              <House size={32} className="text-purple-200" />
            </div>

            <h3 className="mt-4 text-base font-bold text-[#f7f0e5]">
              Your village is waiting
            </h3>

            <p className="mt-2 max-w-xs text-[11px] leading-relaxed text-white/45">
              Your next set of puzzle houses will appear here.
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-xl bg-purple-500/20 px-4 py-2 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/30"
            >
              Load village
            </button>
          </div>
        ) : (
          <div
            className="relative mx-auto max-w-130"
            style={{ height: `${worldHeight}px` }}
          >
            {/* Curved road */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 520 ${worldHeight}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d={roadPath}
                fill="none"
                stroke="#090710"
                strokeWidth="43"
                strokeLinecap="round"
                opacity=".25"
              />

              <path
                d={roadPath}
                fill="none"
                stroke="#d6b782"
                strokeWidth="30"
                strokeLinecap="round"
                opacity=".16"
              />

              <path
                d={roadPath}
                fill="none"
                stroke="#e7c996"
                strokeWidth="2"
                strokeDasharray="5 12"
                strokeLinecap="round"
                opacity=".55"
              />
            </svg>

            {/* Ending point - TOP */}
            <div className="absolute left-1/2 top-0 z-10 flex -translate-x-1/2 flex-col items-center">
              <div className="rounded-full border border-purple-300/25 bg-purple-300/10 p-3">
                <Star size={20} className="text-purple-200" />
              </div>

              <p className="mt-2 whitespace-nowrap text-[8px] font-bold uppercase tracking-[0.2em] text-purple-200">
                More adventures ahead
              </p>
            </div>

            {/* Puzzle houses - FIRST HOUSE AT BOTTOM */}
            {puzzles.map((entry, index) => {
              const active =
                currentEntry?.puzzleId === entry.puzzleId;

              const isScrollTarget =
                scrollTargetId === entry.puzzleId;

              const y =
                worldHeight - 135 - index * 205;

              const left = index % 2 === 0;

              return (
                <div
                  key={entry.puzzleId}
                  ref={
                    isScrollTarget
                      ? currentHouseRef
                      : undefined
                  }
                  className={`absolute z-10 flex w-36 ${
                    left
                      ? "justify-start"
                      : "justify-end"
                  }`}
                  style={{
                    top: `${y - 85}px`,
                    left: left ? "8%" : "auto",
                    right: left ? "auto" : "8%",
                  }}
                >
                  <PuzzleHouse
                    entry={entry}
                    active={active}
                    onClick={() => onSelect(entry)}
                  />
                </div>
              );
            })}

            {/* Starting point - BOTTOM */}
            <div className="absolute bottom-0 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
              <div className="rounded-full border border-amber-300/30 bg-amber-300/10 p-3 shadow-lg shadow-amber-900/20">
                <Crown size={21} className="text-amber-300" />
              </div>

              <p className="mt-2 whitespace-nowrap text-[8px] font-bold uppercase tracking-[0.22em] text-amber-300">
                Start your adventure
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/8 px-4 py-2.5">
        <div className="flex items-center gap-1.5 text-[9px] text-white/50">
          <Check size={11} className="text-emerald-400" />
          Completed
        </div>

        <div className="flex items-center gap-1.5 text-[9px] text-white/50">
          <Star size={11} className="text-amber-300" />
          Current
        </div>

        <div className="flex items-center gap-1.5 text-[9px] text-white/50">
          <Lock size={11} className="text-white/40" />
          Locked
        </div>
      </div>
    </div>
  );
}
