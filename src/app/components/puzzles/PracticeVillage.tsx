"use client";

import {
  Check,
  ChevronDown,
  Crown,
  House,
  LoaderCircle,
  Lock,
  Sparkles,
  Star,
} from "lucide-react";

import { useEffect, useId, useRef, useState } from "react";

import PuzzleHouse from "./PuzzleHouse";

import type { VillagePuzzle } from "@/types/puzzle";

interface PracticeVillageProps {
  puzzles: VillagePuzzle[];
  level: number;
  currentLevel: number;
  levelCount: number;
  puzzleRating: number;
  onLevelChange: (level: number) => void;
  loading: boolean;
  error: string | null;
  onSelect: (entry: VillagePuzzle) => void;
  onRetry: () => void;
}

function LevelPicker({
  level, currentLevel, levelCount, onLevelChange, loading,
}: Pick<PracticeVillageProps, "level" | "currentLevel" | "levelCount" | "onLevelChange" | "loading">) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const close = () => panel.current?.hidePopover();
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        disabled={loading}
        aria-label={`Choose level, Level ${level}${level > currentLevel ? ", locked" : ""}`}
        className="relative h-10 w-28 rounded-lg border border-border bg-surface-elevated text-center text-xs font-semibold text-foreground lg:h-8"
        onClick={(event) => {
          if (!panel.current) return;
          const rect = event.currentTarget.getBoundingClientRect();
          panel.current.style.left = `${rect.left}px`;
          panel.current.style.top = `${rect.bottom + 4}px`;
          panel.current.style.maxHeight = `min(22rem, ${window.innerHeight - rect.bottom - 16}px)`;
        }}
      >
        {level > currentLevel && <Lock size={12} aria-hidden className="absolute left-2 top-1/2 -translate-y-1/2" />}
        Level {level}
        <ChevronDown size={14} aria-hidden className="absolute right-2 top-1/2 -translate-y-1/2" />
      </button>
      <div
        id={id}
        ref={panel}
        popover="auto"
        role="group"
        aria-label="Practice levels"
        className="fixed inset-auto m-0 w-28 overflow-y-auto rounded-lg border border-border bg-surface py-1 text-center text-xs text-foreground shadow-xl [scrollbar-gutter:stable_both-edges]"
        onToggle={(event) => {
          if (event.newState !== "open") return;
          const selected = event.currentTarget.querySelector<HTMLButtonElement>("[aria-current]");
          selected?.focus({ preventScroll: true });
          selected?.scrollIntoView({ block: "center" });
        }}
        onKeyDown={(event) => {
          const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const positions: Record<string, number> = {
            ArrowUp: Math.max(0, index - 1),
            ArrowDown: Math.min(buttons.length - 1, index + 1),
            Home: 0,
            End: buttons.length - 1,
          };
          if (Object.hasOwn(positions, event.key)) {
            event.preventDefault();
            buttons[positions[event.key]]?.focus();
          }
        }}
      >
        {Array.from({ length: levelCount }, (_, i) => {
          const number = i + 1;
          const locked = number > currentLevel;
          return (
            <button
              key={number}
              type="button"
              aria-current={level === number ? "true" : undefined}
              aria-label={locked ? `Level ${number}, locked` : undefined}
              className="relative block min-h-10 w-full rounded-md text-center tabular-nums hover:bg-surface-elevated focus-visible:-outline-offset-2 aria-[current=true]:bg-gold/15 aria-[current=true]:font-semibold aria-[current=true]:text-gold lg:min-h-8"
              onClick={() => {
                panel.current?.hidePopover();
                trigger.current?.focus();
                if (number !== level) onLevelChange(number);
              }}
            >
              {locked && <Lock size={12} aria-hidden className="absolute left-0.5 top-1/2 -translate-y-1/2" />}
              Level {number}
            </button>
          );
        })}
      </div>
    </>
  );
}

export default function PracticeVillage({
  puzzles,
  level,
  currentLevel,
  levelCount,
  puzzleRating,
  onLevelChange,
  loading,
  error,
  onSelect,
  onRetry,
}: PracticeVillageProps) {
  const [listView, setListView] = useState(false);
  const villageScrollRef = useRef<HTMLDivElement>(null);
  const currentHouseRef = useRef<HTMLDivElement>(null);

  const completedCount = puzzles.filter(
    (entry) => entry.status === "completed",
  ).length;

  const currentEntry = puzzles.find((entry) => entry.status === "unlocked");

  const preview = level > currentLevel;
  const scrollTargetId =
    currentEntry?.puzzleId ?? puzzles[preview ? 0 : puzzles.length - 1]?.puzzleId ?? null;

  const progress = puzzles.length ? (completedCount / puzzles.length) * 100 : 0;

  const worldHeight = Math.max(puzzles.length * 205 + 205, 600);

  // Build the road from the bottom towards the top.
  const roadPath = [
    `M260 ${worldHeight - 35}`,

    ...puzzles.map((_, index) => {
      const y = worldHeight - 195 - index * 205;

      const x = index % 2 === 0 ? 115 : 405;

      const previousX = index === 0 ? 260 : (index - 1) % 2 === 0 ? 115 : 405;

      return `C ${previousX} ${y + 90}, ${x} ${y + 90}, ${x} ${y}`;
    }),

    "C 260 90, 260 65, 260 35",
  ].join(" ");

  // Keep the page header still when moving along the road.
  function centerHouse(animate = true) {
    const panel = villageScrollRef.current;
    const house = currentHouseRef.current;
    if (!panel || !house) return;
    const offset =
      house.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    panel.scrollTo({
      top:
        panel.scrollTop +
        offset -
        (panel.clientHeight - house.offsetHeight) / 2,
      behavior:
        animate &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
  }

  useEffect(() => {
    if (!loading && !error && scrollTargetId) centerHouse(false);
  }, [loading, error, scrollTargetId, listView]);

  const target = 300 + level * 100;
  const ready = !loading && !error && puzzles.length > 0;
  const personalHouses = puzzles.filter((item) => item.personal).map((item) => item.position + 1);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-surface">
      {puzzles.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border p-3 sm:px-5">
          <LevelPicker
            level={level}
            currentLevel={currentLevel}
            levelCount={levelCount}
            onLevelChange={onLevelChange}
            loading={loading}
          />
          <div className="min-w-48 flex-1">
            <div className="mb-2 flex flex-wrap justify-between gap-1 text-xs font-medium">
              <span className="text-purple">{target - 100}–{target}</span>
              <span className="text-gold">Your rating {puzzleRating}</span>
              <span className="text-foreground" aria-live="polite">
                {preview ? `Complete Level ${level - 1} to unlock` : `${completedCount} of ${puzzles.length} complete`}
              </span>
            </div>
            <progress
              aria-label="Village progress"
              value={completedCount}
              max={puzzles.length}
              className="sr-only"
            />
            <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
              <div
                className="h-full rounded-full bg-linear-to-r from-purple to-gold"
                style={{ width: progress + "%" }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              className="flex min-h-10 items-center gap-1 rounded-lg border border-gold/30 bg-gold/5 px-3 text-gold"
              disabled={loading}
              onClick={() => level === currentLevel ? centerHouse() : onLevelChange(currentLevel)}
            >
              <Sparkles size={14} aria-hidden />
              {level !== currentLevel
                ? `My level · ${currentLevel}`
                : currentEntry
                ? "House " + (currentEntry.position + 1)
                : "Last house"}
            </button>
            <div
              role="group"
              aria-label="Village view"
              className="flex rounded-xl border border-border bg-background p-1"
            >
              {["Map", "List"].map((view, i) => (
                <button
                  type="button"
                  key={view}
                  aria-pressed={listView === (i === 1)}
                  onClick={() => setListView(i === 1)}
                  className="min-h-9 rounded-lg px-3 text-muted aria-pressed:bg-surface-elevated aria-pressed:text-purple"
                >
                  {view}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {ready && personalHouses.length > 0 && (
        <p className="border-b border-purple/20 bg-purple/10 px-4 py-2 text-center text-xs font-semibold text-purple">
          From your games · {personalHouses.length === 1 ? "House" : "Houses"} {personalHouses.join(", ")}
        </p>
      )}

      {/* Village map */}
      <div
        ref={villageScrollRef}
        role="region"
        aria-label="Puzzle Village houses"
        tabIndex={0}
        className="relative min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, var(--surface-elevated) 0%, var(--surface) 55%, var(--background) 100%)",
        }}
      >
        {loading ? (
          <div
            role="status"
            className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted"
          >
            Loading village…
            <LoaderCircle className="animate-spin text-amber-300" size={30} />
          </div>
        ) : error ? (
          <div className="flex min-h-80 flex-col items-center justify-center text-center">
            <House size={32} className="text-purple-300" />

            <p className="mt-3 text-xs text-red-400">{error}</p>

            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-xl border border-border bg-foreground/6 px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-foreground/10"
            >
              Try again
            </button>
          </div>
        ) : puzzles.length === 0 ? (
          <div className="flex min-h-80 flex-col items-center justify-center text-center">
            <div className="rounded-2xl border border-purple-300/20 bg-purple-300/8 p-4">
              <House size={32} className="text-purple-200" />
            </div>

            <h3 className="mt-4 text-base font-bold text-foreground">
              Your village is waiting
            </h3>

            <p className="mt-2 max-w-xs text-[11px] leading-relaxed text-muted">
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
        ) : listView ? (
          <div className="mx-auto max-w-2xl space-y-2">
            {puzzles.map((entry) => {
              const locked = entry.status === "locked";
              const current = entry.status === "unlocked";
              const Icon = locked ? Lock : current ? Star : Check;
              return (
                <div
                  key={entry.puzzleId}
                  ref={
                    scrollTargetId === entry.puzzleId
                      ? currentHouseRef
                      : undefined
                  }
                >
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => onSelect(entry)}
                    aria-current={current ? "step" : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl border bg-surface p-4 text-left text-sm enabled:hover:bg-surface-elevated ${current ? "border-gold/60" : "border-border"}`}
                  >
                    <Icon
                      aria-hidden
                      size={17}
                      className={
                        locked
                          ? "text-muted"
                          : current
                            ? "text-gold"
                            : "text-green"
                      }
                    />
                    <span className="flex-1 font-semibold">
                      House {entry.position + 1}
                    </span>
                    {entry.rating > 0 && (
                      <span className="text-xs tabular-nums text-muted">
                        {entry.personal && "Your game · ~"}{entry.rating}
                      </span>
                    )}
                    <span className={current ? "text-gold" : "text-muted"}>
                      {locked ? "Locked" : current ? "Continue" : "Replay"}
                    </span>
                  </button>
                </div>
              );
            })}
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
                stroke="var(--background)"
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

              <p className="mt-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.2em] text-purple-200">
                Reach {target}
              </p>
            </div>

            {/* Puzzle houses - FIRST HOUSE AT BOTTOM */}
            {puzzles.map((entry, index) => {
              const active = currentEntry?.puzzleId === entry.puzzleId;

              const isScrollTarget = scrollTargetId === entry.puzzleId;

              const y = worldHeight - 195 - index * 205;

              const left = index % 2 === 0;

              return (
                <div
                  key={entry.puzzleId}
                  ref={isScrollTarget ? currentHouseRef : undefined}
                  className={`absolute z-10 flex w-36 ${
                    left ? "justify-start" : "justify-end"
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

              <p className="mt-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
                {preview ? "Locked" : "Start here"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      {ready && !listView && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/8 px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Check size={11} className="text-emerald-400" />
            Completed
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Star size={11} className="text-amber-300" />
            Current
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Lock size={11} className="text-muted" />
            Locked
          </div>
        </div>
      )}
    </div>
  );
}
