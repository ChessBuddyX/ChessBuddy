"use client";

import type { CSSProperties } from "react";

interface EvalBarProps {
  evaluation: number;
  height?: number | string;
  showScore?: boolean;
  mate?: number | null;
  orientation?: "white" | "black";
}

function formatScore(evaluation: number, mate: number | null): string {
  if (mate !== null) {
    return `M${Math.abs(mate)}`;
  }

  if (Math.abs(evaluation) < 0.05) {
    return "0.0";
  }

  return `${evaluation > 0 ? "+" : ""}${evaluation.toFixed(1)}`;
}

export default function EvalBar({
  evaluation,
  height = 480,
  showScore = true,
  mate = null,
  orientation = "white",
}: EvalBarProps) {
  const safeEval = Number.isFinite(evaluation) ? evaluation : 0;

  // Clamp evaluation to avoid extreme values dominating the bar.
  const clampedEval = Math.max(-10, Math.min(10, safeEval));

  // Convert evaluation into white's percentage advantage.
  // 0 = equal, positive = white advantage, negative = black advantage.
  const whitePercentage =
    mate !== null ? (mate > 0 ? 100 : 0) : 50 + (clampedEval / 10) * 50;

  const isEqual = mate === null && Math.abs(safeEval) < 0.05;
  const isWhiteAdvantage = mate !== null ? mate > 0 : safeEval > 0;
  const isMate = mate !== null;
  const scoreLabel = formatScore(safeEval, mate);

  // console.log("EvalBar received:", evaluation, "Mate:", mate);

  const badgeStyle: CSSProperties = isMate
    ? isWhiteAdvantage
      ? {
          backgroundColor: "var(--gold)",
          color: "var(--primary-foreground)",
          borderColor: "color-mix(in srgb, var(--gold) 75%, transparent)",
          boxShadow:
            "0 0 14px color-mix(in srgb, var(--gold) 28%, transparent)",
        }
      : {
          backgroundColor: "var(--surface-elevated)",
          color: "var(--purple)",
          borderColor: "color-mix(in srgb, var(--purple) 55%, transparent)",
          boxShadow:
            "0 0 14px color-mix(in srgb, var(--purple) 22%, transparent)",
        }
    : isEqual
      ? {
          backgroundColor: "var(--surface-elevated)",
          color: "var(--muted)",
          borderColor: "var(--border)",
        }
      : isWhiteAdvantage
        ? {
            backgroundColor: "var(--cream)",
            color: "var(--primary-foreground)",
            borderColor:
              "color-mix(in srgb, var(--gold-soft) 55%, transparent)",
          }
        : {
            backgroundColor: "var(--background)",
            color: "var(--purple)",
            borderColor:
              "color-mix(in srgb, var(--purple) 32%, var(--border))",
          };

  const frameBorderColor = isMate
    ? isWhiteAdvantage
      ? "color-mix(in srgb, var(--gold) 45%, var(--border))"
      : "color-mix(in srgb, var(--purple) 45%, var(--border))"
    : "var(--border)";

  // Keep the sides visually distinct even when the interface is light.
  const whiteFillBackground =
    isMate && isWhiteAdvantage
      ? "linear-gradient(180deg, var(--gold-soft), var(--eval-white, var(--foreground)) 30%, var(--eval-cream, var(--cream)))"
      : "linear-gradient(180deg, var(--eval-white, var(--foreground)), var(--eval-cream, var(--cream)))";

  const direction = orientation === "white" ? "180deg" : "0deg";
  const blackTrackBackground =
    `linear-gradient(${direction}, var(--eval-black, var(--background)), var(--eval-surface, var(--surface)) 55%, var(--eval-elevated, var(--surface-elevated)))`;

  const seamColor = isEqual
    ? "color-mix(in srgb, var(--purple) 55%, transparent)"
    : isWhiteAdvantage
      ? "var(--gold)"
      : "var(--purple)";

  return (
    <div
      className="flex shrink-0 flex-col items-center gap-2 select-none"
      style={{ height }}
      role="meter"
      aria-label="Position evaluation"
      aria-valuemin={-10}
      aria-valuemax={10}
      aria-valuenow={Number(clampedEval.toFixed(1))}
      aria-valuetext={scoreLabel}
    >
      {showScore && (
        <span
          className="inline-flex h-6 min-w-11 items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-bold tracking-tight tabular-nums transition-all duration-300"
          style={badgeStyle}
        >
          {scoreLabel}
        </span>
      )}

      <div
        className="relative flex-1 w-5 overflow-hidden rounded-lg border bg-background p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-300"
        style={{ borderColor: frameBorderColor }}
      >
        <div
          className="relative h-full w-full overflow-hidden rounded-[5px]"
          style={{ background: blackTrackBackground }}
        >
          {/* White's advantage fill */}
          <div
            className={`absolute left-0 w-full transition-[height] duration-300 ease-out ${
              orientation === "white" ? "bottom-0" : "top-0"
            }`}
            style={{
              height: `${whitePercentage}%`,
              background: whiteFillBackground,
            }}
          >
            {/* Leading edge indicator between White and Black */}
            {whitePercentage > 0 && whitePercentage < 100 && (
              <div
                className={`absolute inset-x-0 h-0.5 transition-colors duration-300 ${
                  orientation === "white" ? "top-0" : "bottom-0"
                }`}
                style={{
                  backgroundColor: seamColor,
                  boxShadow: `0 0 8px ${seamColor}`,
                }}
              />
            )}
          </div>

          {/* Equality & quarter tick markers */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/4 h-px"
          >
            <span className="absolute left-0 h-px w-1 bg-border" />
            <span className="absolute right-0 h-px w-1 bg-border" />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--purple) 40%, transparent)",
            }}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-3/4 h-px"
          >
            <span className="absolute left-0 h-px w-1 bg-border" />
            <span className="absolute right-0 h-px w-1 bg-border" />
          </div>
        </div>
      </div>
    </div>
  );
}
