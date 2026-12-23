"use client";

import type { OpeningTraitScores } from "@/backend/lib/openings/openingCatalog";

interface OpeningTraitBarsProps {
  traits: OpeningTraitScores;
  compact?: boolean;
}

const TRAIT_META: {
  key: keyof OpeningTraitScores;
  label: string;
  color: string;
}[] = [
  { key: "positional", label: "Positional", color: "var(--purple)" },
  { key: "tactical", label: "Tactical", color: "var(--gold)" },
  { key: "aggressive", label: "Aggressive", color: "var(--gold-soft)" },
  { key: "defensive", label: "Defensive", color: "var(--blue)" },
  { key: "basic", label: "Basic", color: "var(--green)" },
  { key: "theory", label: "Theory", color: "var(--cream)" },
];

export default function OpeningTraitBars({
  traits,
  compact = false,
}: OpeningTraitBarsProps) {
  return (
    <div
      className={
        compact
          ? "grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-4 gap-y-2"
          : "grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.75rem),1fr))] gap-x-3 gap-y-2"
      }
    >
      {TRAIT_META.map((trait) => {
        const value = Math.max(0, Math.min(100, traits[trait.key]));

        return (
          <div key={trait.key} className="min-w-0">
            <div className="mb-1 flex items-center justify-between gap-1 text-xs">
              <span className="font-medium text-muted">{trait.label}</span>
              <span
                className="shrink-0 font-mono text-[11px] font-semibold tabular-nums"
                style={{ color: trait.color }}
              >
                {value}%
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full border border-border bg-background">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${value}%`,
                  backgroundColor: trait.color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
