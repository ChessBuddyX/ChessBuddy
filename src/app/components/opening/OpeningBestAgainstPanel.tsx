"use client";

import { useMemo, useState } from "react";
import { Play, ShieldAlert } from "lucide-react";

import {
  ALL_RECOMMENDATION_TAGS,
  type BestAgainstRecommendation,
  type RecommendationTag,
} from "@/backend/lib/openings/openingInsights";

interface OpeningBestAgainstPanelProps {
  openingName: string;
  recommendations: BestAgainstRecommendation[];
  onPracticeLine: (rec: BestAgainstRecommendation) => void;
}

const TAG_BADGE_STYLES: Record<RecommendationTag, string> = {
  Counterintuitive: "border-purple/35 bg-purple/10 text-purple",
  Tricky: "border-gold/35 bg-gold/10 text-gold",
  Aggressive: "border-red-400/35 bg-red-400/10 text-red-300",
  Solid: "border-green/35 bg-green/10 text-green",
  "Surprise Weapon": "border-blue/35 bg-blue/10 text-blue",
};

export default function OpeningBestAgainstPanel({
  openingName,
  recommendations,
  onPracticeLine,
}: OpeningBestAgainstPanelProps) {
  const [selectedTag, setSelectedTag] = useState<RecommendationTag | "all">(
    "all",
  );

  const filtered = useMemo(() => {
    if (selectedTag === "all") return recommendations;
    return recommendations.filter((rec) => rec.tags.includes(selectedTag));
  }, [recommendations, selectedTag]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2 text-gold">
          <ShieldAlert size={16} />
          <span className="text-xs font-bold uppercase tracking-widest">
            Best Against {openingName}
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Effective and unexpected responses to disarm {openingName} players,
          with style tags, difficulty, and practical scoring potential.
        </p>

        {/* Tag Filters */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={selectedTag === "all"}
            onClick={() => setSelectedTag("all")}
            className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
              selectedTag === "all"
                ? "border-gold/50 bg-primary text-primary-foreground"
                : "border-border bg-background text-muted hover:text-foreground"
            }`}
          >
            All ({recommendations.length})
          </button>

          {ALL_RECOMMENDATION_TAGS.map((tag) => {
            const count = recommendations.filter((r) =>
              r.tags.includes(tag),
            ).length;
            if (count === 0) return null;

            return (
              <button
                key={tag}
                type="button"
                aria-pressed={selectedTag === tag}
                onClick={() =>
                  setSelectedTag(selectedTag === tag ? "all" : tag)
                }
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selectedTag === tag
                    ? TAG_BADGE_STYLES[tag]
                    : "border-border bg-background text-muted hover:text-foreground"
                }`}
              >
                {tag} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 text-center text-xs text-muted">
          No recommendations match the selected tag.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => (
            <article
              key={rec.id}
              className="rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-purple">
                    Against {rec.opponentOpening}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-foreground">
                    {rec.recommendedName}
                  </h3>
                </div>

                <div className="shrink-0 text-right">
                  <span className="inline-block rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 font-mono text-xs font-bold text-gold tabular-nums">
                    {rec.effectiveness}%
                  </span>
                  <p className="mt-0.5 text-xs uppercase tracking-wider text-muted">
                    Effective
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {rec.tags.map((tag) => (
                  <span
                    key={tag}
                    className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${TAG_BADGE_STYLES[tag]}`}
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2 rounded-xl border border-border bg-background/50 p-2.5 text-xs">
                <div>
                  <span className="text-muted">Difficulty: </span>
                  <span className="font-semibold text-cream">
                    {rec.difficulty}
                  </span>
                </div>
                <div className="wrap-break-word" title={rec.playingStyle}>
                  <span className="text-muted">Style: </span>
                  <span className="font-semibold text-foreground">
                    {rec.playingStyle}
                  </span>
                </div>
              </div>

              <p className="mt-3 font-mono text-xs text-gold-soft">{rec.pgn}</p>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                {rec.summary}
              </p>

              <div className="mt-2.5 rounded-lg border border-purple/20 bg-purple/5 px-3 py-2 text-xs leading-relaxed text-cream/90">
                <strong className="text-purple">Why unexpected: </strong>
                {rec.whyUnexpected}
              </div>

              <button
                type="button"
                onClick={() => onPracticeLine(rec)}
                className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Play size={13} />
                Practice Weapon on Board
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
