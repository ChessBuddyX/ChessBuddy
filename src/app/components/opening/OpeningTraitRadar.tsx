"use client";

import { useId } from "react";
import type { OpeningTraitScores } from "@/backend/lib/openings/openingCatalog";

interface OpeningTraitRadarProps {
  traits: OpeningTraitScores;
  accent?: "gold" | "purple";
  className?: string;
}

const AXES: {
  key: keyof OpeningTraitScores;
  label: string;
  color: string;
}[] = [
  { key: "tactical", label: "Tactical", color: "var(--gold)" },
  { key: "aggressive", label: "Aggressive", color: "var(--gold-soft)" },
  { key: "theory", label: "Theory", color: "var(--cream)" },
  { key: "positional", label: "Positional", color: "var(--purple)" },
  { key: "defensive", label: "Defensive", color: "var(--blue)" },
  { key: "basic", label: "Basic", color: "var(--green)" },
];

const CENTER = 50;
const RADIUS = 36;
const RINGS = [0.35, 0.68, 1];

function pointAt(index: number, factor: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / AXES.length;
  return {
    x: Number((CENTER + Math.cos(angle) * RADIUS * factor).toFixed(2)),
    y: Number((CENTER + Math.sin(angle) * RADIUS * factor).toFixed(2)),
  };
}

export default function OpeningTraitRadar({
  traits,
  accent = "purple",
  className = "",
}: OpeningTraitRadarProps) {
  const gradId = useId();

  const dataPoints = AXES.map((axis, index) => {
    const score = Math.max(0, Math.min(100, traits[axis.key])) / 100;
    return {
      ...axis,
      value: Math.max(0, Math.min(100, traits[axis.key])),
      ...pointAt(index, score),
    };
  });

  const polygonPoints = dataPoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Style profile: Tactical ${traits.tactical}%, Aggressive ${traits.aggressive}%, Theory ${traits.theory}%, Positional ${traits.positional}%, Defensive ${traits.defensive}%, Basic ${traits.basic}%`}
      className={`overflow-visible select-none ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop
            offset="0%"
            stopColor={accent === "gold" ? "var(--gold)" : "var(--purple)"}
            stopOpacity="0.42"
          />
          <stop
            offset="100%"
            stopColor={accent === "gold" ? "var(--purple)" : "var(--gold)"}
            stopOpacity="0.22"
          />
        </linearGradient>
      </defs>

      {/* Concentric web hexagons */}
      {RINGS.map((ring) => {
        const ringPoints = AXES.map((_, idx) => {
          const pt = pointAt(idx, ring);
          return `${pt.x},${pt.y}`;
        }).join(" ");

        return (
          <polygon
            key={ring}
            points={ringPoints}
            fill="none"
            stroke="var(--border)"
            strokeWidth="0.9"
          />
        );
      })}

      {/* Spokes */}
      {AXES.map((axis, idx) => {
        const outer = pointAt(idx, 1);
        return (
          <line
            key={axis.key}
            x1={CENTER}
            y1={CENTER}
            x2={outer.x}
            y2={outer.y}
            stroke="var(--border)"
            strokeWidth="0.8"
          />
        );
      })}

      {/* Trait profile area */}
      <polygon
        points={polygonPoints}
        fill={`url(#${gradId})`}
        stroke={accent === "gold" ? "var(--gold)" : "var(--purple)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Colored vertices */}
      {dataPoints.map((pt) => (
        <circle
          key={pt.key}
          cx={pt.x}
          cy={pt.y}
          r="2.2"
          fill={pt.color}
          stroke="var(--background)"
          strokeWidth="0.8"
        >
          <title>
            {pt.label}: {pt.value}%
          </title>
        </circle>
      ))}
    </svg>
  );
}
