"use client";

import styles from "./Study.module.css";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Crosshair,
  GitBranch,
  Lightbulb,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
} from "lucide-react";

import type {
  OpeningSummary,
  OpeningTraitScores,
} from "@/backend/lib/openings/openingCatalog";
import {
  ALL_RECOMMENDATION_TAGS,
  type BestAgainstRecommendation,
  type DifficultyLevel,
  type RecommendationTag,
} from "@/backend/lib/openings/openingInsights";
import OpeningMiniBoard from "./OpeningMiniBoard";
import OpeningTraitBars from "./OpeningTraitBars";
import OpeningTraitRadar from "./OpeningTraitRadar";

interface OpeningsCatalogViewProps {
  openings: OpeningSummary[];
  recommendations: BestAgainstRecommendation[];
  trapCountsBySlug?: Record<string, number>;
  totalTraps?: number;
}

type SideFilter = "all" | "white" | "black";
type TraitFilter = keyof OpeningTraitScores | "all";

const TRAIT_FILTERS: {
  key: keyof OpeningTraitScores;
  label: string;
  color: string;
}[] = [
  { key: "tactical", label: "Tactical", color: "var(--gold)" },
  { key: "positional", label: "Positional", color: "var(--purple)" },
  { key: "aggressive", label: "Aggressive", color: "var(--gold-soft)" },
  { key: "defensive", label: "Defensive", color: "var(--blue)" },
  { key: "basic", label: "Beginner-Friendly", color: "var(--green)" },
  { key: "theory", label: "Deep Theory", color: "var(--cream)" },
];

const TRAIT_LABEL: Record<keyof OpeningTraitScores, string> = {
  positional: "Positional",
  tactical: "Tactical",
  aggressive: "Aggressive",
  defensive: "Defensive",
  basic: "Accessible",
  theory: "Theoretical",
};

const TAG_STYLE: Record<RecommendationTag, string> = {
  Counterintuitive: "border-purple/35 bg-purple/10 text-purple",
  Tricky: "border-gold/35 bg-gold/10 text-gold",
  Aggressive: "border-red-400/30 bg-red-400/10 text-red-300",
  Solid: "border-green/35 bg-green/10 text-green",
  "Surprise Weapon": "border-blue/35 bg-blue/10 text-blue",
};

const DIFFICULTY_STYLE: Record<DifficultyLevel, string> = {
  Beginner: "border-green/35 bg-green/10 text-green",
  Intermediate: "border-gold/35 bg-gold/10 text-gold",
  Advanced: "border-purple/35 bg-purple/10 text-purple",
};

function EffectivenessRing({ value }: { value: number }) {
  const gradId = useId();
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative flex size-10 shrink-0 items-center justify-center"
      title={`Practical Effectiveness: ${clamped}%`}
    >
      <svg viewBox="0 0 36 36" className="size-full -rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--purple)" />
            <stop offset="100%" stopColor="var(--gold)" />
          </linearGradient>
        </defs>
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth="3"
        />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-bold text-gold tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}

function getDominantTrait(traits: OpeningTraitScores): {
  label: string;
  score: number;
} {
  let bestKey: keyof OpeningTraitScores = "tactical";
  let bestScore = -1;

  (Object.keys(traits) as (keyof OpeningTraitScores)[]).forEach((key) => {
    if (traits[key] > bestScore) {
      bestScore = traits[key];
      bestKey = key;
    }
  });

  return { label: TRAIT_LABEL[bestKey], score: bestScore };
}

export default function OpeningsCatalogView({
  openings,
  recommendations,
  trapCountsBySlug = {},
  totalTraps = 0,
}: OpeningsCatalogViewProps) {
  const [query, setQuery] = useState("");
  const [sideFilter, setSideFilter] = useState<SideFilter>("all");
  const [traitFilter, setTraitFilter] = useState<TraitFilter>("all");
  const [selectedRecTag, setSelectedRecTag] = useState<
    RecommendationTag | "all"
  >("all");
  const [selectedTargetSlug, setSelectedTargetSlug] = useState<string>("all");

  const totalNamedLines = useMemo(
    () => openings.reduce((sum, opening) => sum + opening.lineCount, 0),
    [openings],
  );

  const openingBySlug = useMemo(
    () => new Map(openings.map((opening) => [opening.slug, opening])),
    [openings],
  );

  const filteredOpenings = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    const matched = openings.filter((opening) => {
      if (sideFilter !== "all" && opening.primarySide !== sideFilter) {
        return false;
      }

      if (traitFilter !== "all" && opening.traits[traitFilter] < 75) {
        return false;
      }

      if (!normalized) return true;

      return (
        opening.name.toLowerCase().includes(normalized) ||
        opening.ecoRange.toLowerCase().includes(normalized) ||
        opening.firstMoves.toLowerCase().includes(normalized) ||
        opening.description.toLowerCase().includes(normalized)
      );
    });

    if (traitFilter !== "all") {
      return [...matched].sort(
        (a, b) => b.traits[traitFilter] - a.traits[traitFilter],
      );
    }

    return matched;
  }, [openings, query, sideFilter, traitFilter]);

  const filteredRecommendations = useMemo(() => {
    return recommendations.filter((rec) => {
      if (
        selectedTargetSlug !== "all" &&
        rec.targetSlug !== selectedTargetSlug
      ) {
        return false;
      }
      if (selectedRecTag !== "all" && !rec.tags.includes(selectedRecTag)) {
        return false;
      }
      return true;
    });
  }, [recommendations, selectedRecTag, selectedTargetSlug]);

  return (
    <div className={styles.catalog}>
      <div className="mx-auto max-w-7xl">
        {/* Cinematic Repertoire Hero Banner */}
        <section className="relative mb-7 overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-7">
          {/* Ambient theme glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-12 size-64 rounded-full bg-purple/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-gold/10 blur-3xl"
          />

          {/* Subtle decorative chessboard lattice */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 hidden grid-cols-4 gap-0.5 opacity-[0.06] sm:grid"
          >
            {Array.from({ length: 16 }).map((_, idx) => {
              const row = Math.floor(idx / 4);
              const col = idx % 4;
              return (
                <span
                  key={idx}
                  className={`size-5 rounded-xs ${
                    (row + col) % 2 === 0 ? "bg-cream" : "bg-purple"
                  }`}
                />
              );
            })}
          </div>

          <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-purple/30 bg-purple/10 px-3 py-1 text-purple">
                <BookOpen size={14} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em]">
                  ChessBuddy Repertoire
                </span>
              </div>

              <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                Chess openings
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                Choose a position to study its plans, practise a line or spot a
                trap.
              </p>
            </div>

            {/* Repertoire Stat Tiles */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:shrink-0">
              <div className="rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <BookOpen size={13} className="text-purple" />
                  Openings
                </div>
                <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                  {openings.length}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <GitBranch size={13} className="text-gold" />
                  Named Lines
                </div>
                <p className="mt-1 font-mono text-xl font-bold text-gold tabular-nums">
                  {totalNamedLines.toLocaleString()}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <Swords size={13} className="text-purple" />
                  Trap Drills
                </div>
                <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                  {totalTraps}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <ShieldAlert size={13} className="text-gold" />
                  Weapons
                </div>
                <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                  {recommendations.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Explore openings</h2>
          <a
            href="#responses"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-gold hover:underline"
          >
            Find a reply <ArrowRight size={15} aria-hidden />
          </a>
        </div>
        {/* Search, Side & Style Filters */}
        <div className="mb-3 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search openings, ECO, or moves..."
                aria-label="Search openings"
                className="w-full rounded-xl border border-border bg-surface py-2.5 pr-3.5 pl-9 text-sm text-foreground outline-none placeholder:text-muted focus:border-purple/60"
              />
            </div>

            <div
              role="group"
              aria-label="Filter by opening side"
              className="inline-flex self-start rounded-xl border border-border bg-surface p-1"
            >
              {(
                [
                  { value: "all", label: "All Sides" },
                  { value: "white", label: "White" },
                  { value: "black", label: "Black" },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSideFilter(option.value)}
                  aria-pressed={sideFilter === option.value}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sideFilter === option.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Style Spectrum Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Style
            </span>

            <button
              type="button"
              onClick={() => setTraitFilter("all")}
              aria-pressed={traitFilter === "all"}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                traitFilter === "all"
                  ? "border-gold/50 bg-primary text-primary-foreground"
                  : "border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              All styles
            </button>

            {TRAIT_FILTERS.map((item) => {
              const active = traitFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTraitFilter(active ? "all" : item.key)}
                  aria-pressed={active}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "border-purple/55 bg-purple/15 text-foreground"
                      : "border-border bg-surface text-muted hover:border-purple/35 hover:text-foreground"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2 text-sm">
          <p role="status" className="text-muted">
            <strong className="font-semibold tabular-nums text-foreground">
              {filteredOpenings.length}
            </strong>{" "}
            of {openings.length} openings
            {traitFilter !== "all" && " · Style score ≥ 75%"}
          </p>
          {(query || sideFilter !== "all" || traitFilter !== "all") && (
            <button
              type="button"
              className="rounded-lg px-2 font-semibold text-purple hover:underline"
              onClick={() => {
                setQuery("");
                setSideFilter("all");
                setTraitFilter("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {/* Openings Grid */}
        {filteredOpenings.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface px-6 py-14 text-center">
            <p className="text-sm font-medium text-foreground">
              No openings match your current filters.
            </p>
            <p className="mt-1 text-xs text-muted">
              Try clearing the style filter or searching for Sicilian, Italian,
              or an ECO code.
            </p>
          </div>
        ) : (
          <div className={styles.cards}>
            {filteredOpenings.map((opening) => {
              const trapCount = trapCountsBySlug[opening.slug] ?? 0;
              const dominant = getDominantTrait(opening.traits);

              return (
                <Link
                  key={opening.slug}
                  href={`/openings/${opening.slug}`}
                  data-side={opening.primarySide}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-purple/45 hover:bg-surface-elevated/90"
                >
                  {/* Subtle top edge accent */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-purple/35 via-gold/55 to-purple/35 opacity-60 transition-opacity group-hover:opacity-100"
                  />

                  {/* Visual Header: Mini Chessboard + Identity */}
                  <div className="flex items-start gap-4">
                    <OpeningMiniBoard
                      pgn={opening.firstMoves}
                      orientation={opening.primarySide}
                      className="w-20 shrink-0 transition-transform duration-300 group-hover:scale-[1.03]"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                          {opening.ecoRange}
                        </span>

                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                            opening.primarySide === "white"
                              ? "border-cream/30 bg-cream/10 text-cream"
                              : "border-purple/30 bg-purple/10 text-purple"
                          }`}
                        >
                          {opening.primarySide}
                        </span>

                        {trapCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold tabular-nums">
                            <Swords size={10} />
                            {trapCount} {trapCount === 1 ? "trap" : "traps"}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 text-balance font-serif text-xl font-semibold leading-tight tracking-tight text-foreground transition-colors group-hover:text-gold">
                        {opening.name}
                      </h2>

                      <p className="mt-1 wrap-break-word font-mono text-xs text-gold-soft/90">
                        {opening.firstMoves}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 font-mono text-[11px] font-bold text-gold tabular-nums">
                          {opening.lineCount} Lines
                        </span>

                        <span className="text-[11px] font-medium text-purple">
                          {dominant.label} · {dominant.score}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3.5 mb-4 text-sm leading-relaxed text-muted">
                    {opening.description}
                  </p>

                  {/* 6-Axis Trait Radar + Percentage Bars */}
                  <div className={styles.profile}>
                    <OpeningTraitRadar
                      traits={opening.traits}
                      accent={
                        opening.primarySide === "white" ? "gold" : "purple"
                      }
                      className="size-19 shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <OpeningTraitBars traits={opening.traits} />
                    </div>
                  </div>

                  {/* Footer CTA */}
                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3.5 text-xs font-semibold">
                    <div className="flex items-center gap-2 text-[11px] text-muted">
                      <span className="text-purple transition-colors group-hover:text-gold">
                        Study this opening
                      </span>
                    </div>

                    <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-muted transition-all group-hover:border-gold/40 group-hover:bg-primary group-hover:text-primary-foreground">
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Best against Section */}
        <section
          id="responses"
          className="mt-12 scroll-mt-20 border-t border-border pt-6"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-1.5 flex items-center gap-2 text-gold">
                <ShieldAlert size={17} />
                <span className="text-xs font-bold uppercase tracking-[0.18em]">
                  Best against
                </span>
              </div>

              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                Find a reply
              </h2>

              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted sm:text-sm">
                Pick what your opponent plays and filter by style to find
                effective, practical counter-openings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedTargetSlug}
                onChange={(event) => setSelectedTargetSlug(event.target.value)}
                aria-label="Filter by opponent opening"
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground outline-none focus:border-purple/60"
              >
                <option value="all">All Opponent Openings</option>
                {openings.map((op) => (
                  <option key={op.slug} value={op.slug}>
                    Against {op.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Style Tag Chips */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedRecTag("all")}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                selectedRecTag === "all"
                  ? "border-gold/50 bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted hover:text-foreground"
              }`}
            >
              All Styles
            </button>

            {ALL_RECOMMENDATION_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setSelectedRecTag(selectedRecTag === tag ? "all" : tag)
                }
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  selectedRecTag === tag
                    ? TAG_STYLE[tag]
                    : "border-border bg-background text-muted hover:text-foreground"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {/* Recommendation Cards */}
          <div className={styles.cards}>
            {filteredRecommendations.slice(0, 9).map((rec) => {
              const targetOpening = openingBySlug.get(rec.targetSlug);
              const weaponSide: "white" | "black" =
                targetOpening?.primarySide === "white" ? "black" : "white";

              return (
                <div
                  key={rec.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-elevated/45 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:bg-surface-elevated/85"
                >
                  {/* Top Gold/Purple Accent */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-gold/60 via-purple/55 to-gold/30 opacity-65 transition-opacity group-hover:opacity-100"
                  />

                  {/* Subtle corner glow */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-12 -right-12 size-28 rounded-full bg-gold/10 blur-2xl transition-opacity group-hover:opacity-100"
                  />

                  {/* Header: Mini Board + Weapon Title + Effectiveness Gauge */}
                  <div className="relative flex flex-wrap items-start gap-3.5">
                    <OpeningMiniBoard
                      pgn={rec.pgn}
                      orientation={weaponSide}
                      className="w-20 shrink-0 transition-transform duration-300 group-hover:scale-[1.03]"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                                weaponSide === "white"
                                  ? "border-cream/30 bg-cream/10 text-cream"
                                  : "border-purple/30 bg-purple/10 text-purple"
                              }`}
                            >
                              {weaponSide}
                            </span>

                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${DIFFICULTY_STYLE[rec.difficulty]}`}
                            >
                              {rec.difficulty}
                            </span>
                          </div>

                          <p className="mt-1.5 text-xs font-medium text-purple">
                            Against {rec.opponentOpening}
                          </p>
                        </div>

                        <EffectivenessRing value={rec.effectiveness} />
                      </div>

                      <h3 className="mt-1 text-base font-bold tracking-tight text-foreground transition-colors group-hover:text-gold">
                        {rec.recommendedName}
                      </h3>
                    </div>
                  </div>

                  {/* Move Order Pill */}
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-border/80 bg-background/75 px-2.5 py-1.5">
                    <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Moves
                    </span>
                    <span className="wrap-break-word font-mono text-xs font-medium text-gold-soft">
                      {rec.pgn}
                    </span>
                  </div>

                  {/* Style Tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {rec.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TAG_STYLE[tag]}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Summary */}
                  <p className="mt-2.5 text-xs leading-relaxed text-muted">
                    {rec.summary}
                  </p>

                  {/* Surprise Factor Callout */}
                  <div className="mt-3 mb-3.5 rounded-xl border border-purple/25 bg-purple/10 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold">
                      <Lightbulb size={11} />
                      Why It Works
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-cream/90">
                      {rec.whyUnexpected}
                    </p>
                  </div>

                  {/* Footer */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5 text-[11px]">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-muted">
                      <Crosshair size={12} className="shrink-0 text-purple" />
                      <span className="wrap-break-word">{rec.playingStyle}</span>
                    </span>

                    <Link
                      href={`/openings/${rec.recommendedSlug ?? rec.targetSlug}?tab=best-against`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold transition-all group-hover:border-gold group-hover:bg-primary group-hover:text-primary-foreground"
                    >
                      <Sparkles size={12} />
                      Explore
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
