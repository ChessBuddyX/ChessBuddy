"use client";

import OriginMenu from "@/app/components/OriginMenu";
import { Locked, SampleRows, useGuest } from "../guest/GuestProvider";
import styles from "./Study.module.css";
import { useAccess } from "@/app/AccessSession";
import { FREE_CHOICES, TRIAL_ENDED_MESSAGE } from "@/types/access";
import { BestAgainstCard, LockedOpening, OpeningCard } from "./CatalogCards";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  Search,
  ShieldAlert,
  Swords,
} from "lucide-react";

import type {
  OpeningSummary,
  OpeningTraitScores,
} from "@/backend/lib/openings/openingCatalog";
import {
  ALL_RECOMMENDATION_TAGS,
  type BestAgainstRecommendation,
  type RecommendationTag,
} from "@/backend/lib/openings/openingInsights";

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

const TAG_STYLE: Record<RecommendationTag, string> = {
  Counterintuitive: "border-purple/35 bg-purple/10 text-purple",
  Tricky: "border-gold/35 bg-gold/10 text-gold",
  Aggressive: "border-red-400/30 bg-red-400/10 text-red-300",
  Solid: "border-green/35 bg-green/10 text-green",
  "Surprise Weapon": "border-blue/35 bg-blue/10 text-blue",
};

export default function OpeningsCatalogView({
  openings,
  recommendations,
  trapCountsBySlug = {},
  totalTraps = 0,
}: OpeningsCatalogViewProps) {
  const { guest } = useGuest();
  const access = useAccess();
  const limited = !guest && access?.limited !== false;
  const starters = openings.slice(0, FREE_CHOICES);
  const locked = (slug: string) => limited && !starters.some(opening => opening.slug === slug);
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

              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Chess openings
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                {access?.limited
                  ? `${TRIAL_ENDED_MESSAGE} You can still study the first ${FREE_CHOICES} openings.`
                  : "Choose a position to study its plans, practise a line or spot a trap."}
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
            {filteredOpenings.map(opening => (
              <div key={opening.slug}>
                {locked(opening.slug) ? <LockedOpening name={opening.name} pending={!access} /> :
                  <OpeningCard opening={opening} trapCount={trapCountsBySlug[opening.slug] ?? 0} />}
              </div>
            ))}
          </div>
        )}

        {/* Best against Section */}
        {guest ? <section id="responses" className="mt-10 scroll-mt-20">
          <Locked feature="lines" title="Recommended replies">
            <SampleRows rows={["Sicilian Defense", "French Defense", "Queen’s Gambit Declined"]} />
          </Locked>
        </section> : (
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
              <OriginMenu label="Filter by opponent opening" className="min-w-0 max-w-full w-72"
                value={selectedTargetSlug} options={["all", ...openings.map(op => op.slug)]}
                format={slug => slug === "all" ? "All Opponent Openings" : "Against " + (openings.find(op => op.slug === slug)?.name ?? slug)}
                onSelect={setSelectedTargetSlug} />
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
            {filteredRecommendations.slice(0, 9).map(rec => (
              <div key={rec.id}>
                {locked(rec.targetSlug) || locked(rec.recommendedSlug ?? rec.targetSlug) ? <LockedOpening name={rec.recommendedName} pending={!access} /> : <BestAgainstCard
                  rec={rec}
                  side={openingBySlug.get(rec.targetSlug)?.primarySide === "white" ? "black" : "white"}
                />}
              </div>
            ))}
          </div>
        </section>)}
      </div>
    </div>
  );
}
