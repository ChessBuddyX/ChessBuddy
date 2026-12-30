"use client";

import {
  Award,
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

import Link from "next/link";
import PuzzleHouse, { artStatus } from "./PuzzleHouse";
import { PuzzleHouseArt } from "./PuzzleHouseArt";
import { CardDialog } from "./VillageCard";
import { PawnJourney, PawnToken } from "./EternalPawn";
import pawnStyles from "./EternalPawn.module.css";
import { achievementsHref, chapters, levels } from "./village";
import { palette, VillageScenery } from "./VillageScenery";
import styles from "./Village.module.css";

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
  level, currentLevel, levelCount, onLevelChange, loading, finished,
}: Pick<PracticeVillageProps, "level" | "currentLevel" | "levelCount" | "onLevelChange" | "loading"> & { finished: boolean }) {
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
        className="relative h-10 w-24 rounded-lg border border-border bg-surface-elevated text-center text-xs font-semibold text-foreground sm:w-28 lg:h-8"
        onClick={(event) => {
          if (!panel.current) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const below = window.innerHeight - rect.bottom;
          const above = below < 260 && rect.top > below;
          const left = Math.max(8, Math.min(rect.left, window.innerWidth - 328));
          panel.current.style.left = `${left}px`;
          panel.current.style.transformOrigin = `${rect.left + rect.width / 2 - left}px ${above ? "bottom" : "top"}`;
          panel.current.style.top = above ? "auto" : `${rect.bottom + 4}px`;
          panel.current.style.bottom = above ? `${window.innerHeight - rect.top + 4}px` : "auto";
          panel.current.style.maxHeight = `min(26rem, ${(above ? rect.top : below) - 16}px)`;
        }}
      >
        {level > currentLevel && <Lock size={12} aria-hidden className="absolute left-1 top-1/2 -translate-y-1/2" />}
        Level {level}
        <ChevronDown size={14} aria-hidden className="absolute right-2 top-1/2 -translate-y-1/2" />
      </button>
      <div
        id={id}
        ref={panel}
        popover="auto"
        role="group"
        aria-label="Practice levels"
        className="origin-popover fixed inset-auto m-0 w-80 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-2 text-left text-xs text-foreground shadow-xl"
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
        {chapters.map((chapter) => (
          <section key={chapter.number}>
            <h3 className="px-2 pt-3 pb-1 font-bold text-gold">{chapter.number} · {chapter.title}</h3>
            <p className="px-2 pb-2 leading-relaxed text-muted">{chapter.description}</p>
            {levels.slice(chapter.first - 1, Math.min(levelCount, chapter.last)).map(({ number, name }) => {
              const locked = number > currentLevel;
              const Icon = locked ? Lock : finished || number < currentLevel ? Check : Star;
              return (
                <button
                  key={number}
                  type="button"
                  aria-current={level === number ? "true" : undefined}
                  aria-label={`Level ${number}, ${name}${locked ? ", locked" : ""}`}
                  className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-surface-elevated focus-visible:-outline-offset-2 aria-[current=true]:bg-gold/15 aria-[current=true]:font-semibold aria-[current=true]:text-gold"
                  onClick={() => {
                    panel.current?.hidePopover();
                    trigger.current?.focus();
                    if (number !== level) onLevelChange(number);
                  }}
                >
                  <Icon size={13} aria-hidden />
                  <span className="w-5 tabular-nums">{number}</span>
                  {name}
                </button>
              );
            })}
          </section>
        ))}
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
  const [showJourney, setShowJourney] = useState(false);
  const villageScrollRef = useRef<HTMLDivElement>(null);
  const currentHouseRef = useRef<HTMLDivElement>(null);

  const completedCount = puzzles.filter(
    (entry) => entry.status === "completed",
  ).length;

  const currentEntry = puzzles.find((entry) => entry.status === "unlocked");

  const preview = level > currentLevel;
  const finished = currentLevel === levelCount && level === currentLevel && completedCount === 10;
  const traveler = currentEntry ?? (finished ? puzzles.at(-1) : undefined);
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
    const panel = villageScrollRef.current;
    if (!panel || loading || error || !scrollTargetId) return;
    const observer = new ResizeObserver(() => centerHouse(false));
    observer.observe(panel);
    return () => observer.disconnect();
  }, [loading, error, scrollTargetId, listView]);

  const [storySize, setStorySize] = useState(1);
  const story = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; y: number; size: number; height: number; moved: boolean } | null>(null);
  const place = levels[level - 1];
  const { chapter } = place;
  const travelerName = finished ? "Promoted queen" : chapter.pawn;
  const travelerLabel = `The Eternal Pawn · ${travelerName} · View journey`;
  const target = 300 + level * 100;
  const ready = !loading && !error && puzzles.length > 0;
  const personalHouses = puzzles.filter((item) => item.personal).map((item) => item.position + 1);

  return (
    <div className={styles.village} style={palette(place)}>
      {ready && showJourney && (
        <CardDialog title="The Eternal Pawn" onDismiss={() => setShowJourney(false)}>
          <div className="mt-5">
            <PawnJourney completed={finished ? levelCount : currentLevel - 1} />
            <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold" href={achievementsHref}>
              <Award size={16} /> View achievements
            </Link>
          </div>
        </CardDialog>
      )}
      {ready && (
        <div className={styles.storyClip} style={{ gridTemplateRows: storySize + "fr" }}>
          <div className="overflow-hidden">
            <header ref={story} key={level} className={styles.story} aria-live="polite">
              <div>
                <small>Chapter {chapter.number} · {chapter.title}</small>
                <h2>Level {level} · {place.name}</h2>
                <p>{chapter.description}</p>
              </div>
            </header>
          </div>
        </div>
      )}
      {puzzles.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-border p-2 sm:gap-3 sm:px-5 sm:py-3">
          <LevelPicker
            level={level}
            currentLevel={currentLevel}
            levelCount={levelCount}
            finished={puzzleRating >= 300 + levelCount * 100}
            onLevelChange={onLevelChange}
            loading={loading}
          />
          <div className="min-w-48 flex-1 max-md:order-last max-md:basis-full">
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
            <div className="relative">
              <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-linear-to-r from-purple to-gold"
                  style={{ width: progress + "%" }}
                />
              </div>
              {ready && (
                <button
                  type="button"
                  className="absolute top-1/2 left-1/2 grid h-8 w-14 -translate-1/2 touch-none cursor-ns-resize place-items-center select-none md:hidden"
                  aria-label={storySize ? "Collapse level description" : "Expand level description"}
                  aria-expanded={storySize > 0}
                  onPointerDown={event => {
                    const height = story.current?.offsetHeight;
                    if (!height || !event.isPrimary || event.button !== 0) return;
                    drag.current = { id: event.pointerId, y: event.clientY, size: storySize, height, moved: false };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={event => {
                    const start = drag.current;
                    if (!start || start.id !== event.pointerId || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                    const delta = event.clientY - start.y;
                    if (!start.moved && Math.abs(delta) < 4) return;
                    start.moved = true;
                    setStorySize(Math.max(0, Math.min(1, start.size + delta / start.height)));
                  }}
                  onClick={event => {
                    if (!event.detail || !drag.current?.moved) setStorySize(storySize ? 0 : 1);
                    drag.current = null;
                  }}
                >
                  <ChevronDown
                    aria-hidden
                    size={18}
                    className={`w-11 rounded-md bg-surface-elevated text-muted motion-safe:transition-transform ${storySize > 0 ? "rotate-180" : ""}`}
                  />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold max-[460px]:contents">
            <button
              type="button"
              className="flex min-h-10 items-center gap-1 rounded-lg border border-gold/30 bg-gold/5 px-1.5 text-gold sm:px-2"
              disabled={loading}
              onClick={() => level === currentLevel ? centerHouse() : onLevelChange(currentLevel)}
            >
              <Sparkles size={14} className="max-[365px]:hidden" aria-hidden />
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
                  className="min-h-9 rounded-lg px-1.5 text-muted aria-pressed:bg-surface-elevated aria-pressed:text-purple sm:px-3"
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

      <div className={styles.scene}>
        <VillageScenery level={place} />
        <div
          ref={villageScrollRef}
          role="region"
          aria-label="Puzzle Village houses"
          tabIndex={0}
          className="absolute inset-0 overflow-y-auto px-3 py-5 sm:px-6"
        >
          {loading ? (
            <div
              role="status"
              className="flex min-h-48 items-center justify-center gap-3 text-sm text-white"
            >
              Loading village…
              <LoaderCircle className="animate-spin text-amber-300" size={30} />
            </div>
          ) : error ? (
            <div className="flex min-h-80 flex-col items-center justify-center text-center">
              <House size={32} className="text-purple-300" />

              <p className="mt-3 text-sm text-rose-200">{error}</p>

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
                const locked = entry.status === "locked" || entry.replayLocked;
                const current = entry.status === "unlocked";
                return (
                  <div
                    key={entry.puzzleId}
                    className="flex items-center gap-1.5"
                    ref={
                      scrollTargetId === entry.puzzleId
                        ? currentHouseRef
                        : undefined
                    }
                  >
                    {entry === traveler && (
                      <button type="button" className="size-11 shrink-0 cursor-pointer rounded-full border border-gold/50 bg-surface"
                        aria-label={travelerLabel} aria-haspopup="dialog" onClick={() => setShowJourney(true)}>
                        <PawnToken chapter={chapter} promoted={finished} />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => onSelect(entry)}
                      aria-current={current ? "step" : undefined}
                      className={`flex w-full items-center gap-2 rounded-xl border bg-surface p-2 text-left text-sm enabled:hover:bg-surface-elevated sm:gap-3 sm:p-4 ${current ? "border-gold/60" : "border-border"}`}
                    >
                      <PuzzleHouseArt className={styles.miniHouse} index={level - 1} status={artStatus[entry.status]} />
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
                  stroke="var(--accent)"
                  strokeWidth="30"
                  strokeLinecap="round"
                  opacity=".16"
                />

                <path
                  d={roadPath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeDasharray="5 12"
                  strokeLinecap="round"
                  opacity=".55"
                />
              </svg>

              {/* Ending point - TOP */}
              <div className="absolute left-1/2 top-0 z-10 flex -translate-x-1/2 flex-col items-center">
                <div className="rounded-full border border-purple-300/25 bg-purple-300/10 p-3">
                  <Star size={20} className="text-white" />
                </div>

                <p className="mt-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.2em] text-white">
                  {completedCount === puzzles.length ? "Reached" : "Reach"} {target}
                </p>
              </div>

              {/* Puzzle houses - FIRST HOUSE AT BOTTOM */}
              {puzzles.map((entry, index) => {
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
                      level={level}
                      onClick={() => onSelect(entry)}
                    />
                    {entry === traveler && (
                      <button type="button" className={pawnStyles.traveler} data-left={left}
                        aria-label={travelerLabel} aria-haspopup="dialog" onClick={() => setShowJourney(true)}>
                        <PawnToken chapter={chapter} promoted={finished} />
                        {travelerName}
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Starting point - BOTTOM */}
              <div className="absolute bottom-0 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
                <div className="rounded-full border border-amber-300/30 bg-amber-300/10 p-3 shadow-lg shadow-amber-900/20">
                  <Crown size={21} className="text-amber-300" />
                </div>

                <p className="mt-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
                  {preview ? "Locked" : completedCount ? "Level " + level : "Start here"}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {ready && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-t border-border py-1.5 pr-14 pl-2 sm:gap-x-4 sm:pr-20 sm:pl-4">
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
          <Link href={achievementsHref} className="ml-auto flex min-h-8 min-w-8 items-center justify-center gap-1.5 text-xs font-semibold text-gold" aria-label="View achievements">
            <Award size={16} /> <span className="max-[430px]:sr-only">Achievements</span>
          </Link>
        </div>
      )}
    </div>
  );
}
