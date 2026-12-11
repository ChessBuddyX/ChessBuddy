"use client";

interface EvalBarProps {
  evaluation: number;
  height?: number | string;
  showScore?: boolean;
  mate?: number | null;
}

export default function EvalBar({
  evaluation,
  height = 480,
  showScore = true,
  mate = null,
}: EvalBarProps) {
  // Clamp evaluation to avoid extreme values dominating the bar.
  const clampedEval = Math.max(-10, Math.min(10, evaluation));

  // Convert evaluation into white's percentage advantage.
  // 0 = equal, positive = white advantage, negative = black advantage.
  const whitePercentage =
    mate !== null ? (mate > 0 ? 100 : 0) : 50 + (clampedEval / 10) * 50;

  const isWhiteAdvantage = mate !== null ? mate > 0 : evaluation >= 0;

  return (
    <div className="flex flex-col items-center gap-2" style={{ height }}>
      {showScore && (
        <span className="text-xs font-semibold text-muted-foreground">
          {mate !== null
            ? `M${Math.abs(mate)}`
            : `${evaluation > 0 ? "+" : ""}${evaluation.toFixed(1)}`}
        </span>
      )}

      <div className="relative flex-1 w-3 overflow-hidden rounded-full bg-neutral-800">
        {/* White's advantage */}
        <div
          className="absolute bottom-0 left-0 w-full bg-neutral-100 transition-all duration-300 ease-out"
          style={{ height: `${whitePercentage}%` }}
        />

        {/* Black's advantage */}
        <div
          className="absolute top-0 left-0 w-full bg-neutral-800 transition-all duration-300 ease-out"
          style={{ height: `${100 - whitePercentage}%` }}
        />
      </div>
    </div>
  );
}
