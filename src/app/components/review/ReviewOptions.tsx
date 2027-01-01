import { ArrowRight, ChartNoAxesCombined, LockKeyhole, Sparkles } from "lucide-react";
import { useState } from "react";
import css from "./ReviewResults.module.css";

import type { ReviewSide } from "@/types/game-review";
import { TRIAL_LOCK_LABEL } from "@/types/access";
import {
  ADVANCED_REVIEW_DEPTH,
  REVIEW_DEPTHS,
  reviewName,
  type ReviewDepth,
} from "@/backend/lib/game-review/config";

interface ReviewOptionsProps {
  savedDepth?: number;
  failedDepth?: ReviewDepth;
  detectedSide?: "white" | "black";
  savedSide?: ReviewSide;
  quotaReached?: boolean;
  advancedLocked?: boolean;
  onStart: (depth: ReviewDepth, side: ReviewSide) => void;
}

function LockedAdvancedReview() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-elevated p-3 text-sm">
      <LockKeyhole size={17} className="shrink-0 text-gold" aria-hidden />
      <div>
        <strong>Advanced Review</strong>
        <p className="mt-1 text-xs text-muted">Depth {ADVANCED_REVIEW_DEPTH} · {TRIAL_LOCK_LABEL}</p>
      </div>
    </div>
  );
}

export default function ReviewOptions({ savedDepth, detectedSide, savedSide, quotaReached, advancedLocked, failedDepth, onStart }: ReviewOptionsProps) {
  const [selectedSide, setSide] = useState<ReviewSide>();
  const side = selectedSide ?? savedSide ?? detectedSide;
  if (savedDepth === ADVANCED_REVIEW_DEPTH) return null;
  if (savedDepth && advancedLocked) return <LockedAdvancedReview />;
  return (
    <details open={!savedDepth || !!failedDepth} className={`${css.setup} space-y-3 py-3`}>
      <summary className="cursor-pointer font-semibold">{savedDepth ? "Upgrade to Advanced review" : "Set up your review"}</summary>
      <fieldset>
        <legend className="text-xs font-semibold">{savedDepth ? "Your side for the next review" : "Which side did you play?"}</legend>
        <div className="mt-2 flex gap-1 rounded-xl border border-border bg-background p-1">
          {(["white", "black", "study"] as const).map((choice) => (
            <button key={choice} type="button" aria-pressed={choice === side}
              onClick={() => setSide(choice)}
              className="min-h-11 flex-1 cursor-pointer rounded-lg text-xs font-semibold capitalize text-muted aria-pressed:bg-surface-elevated aria-pressed:text-gold">
              {side === choice && "✓ "}{choice === "study" ? "Study only" : choice === "white" ? "White" : "Black"}
            </button>
          ))}
        </div>
        {side === "study" && (
          <p className="mt-2 text-xs leading-relaxed text-muted" role="status">
            This review won’t affect your performance stats.
          </p>
        )}
      </fieldset>
      {!savedDepth && (
        <h3 className="text-sm font-semibold text-foreground">Choose a game review</h3>
      )}
      {REVIEW_DEPTHS.filter((depth) => depth !== savedDepth).map((depth) => {
        const advanced = depth === ADVANCED_REVIEW_DEPTH;
        if (advanced && advancedLocked) return <LockedAdvancedReview key={depth} />;
        const Icon = advanced ? Sparkles : ChartNoAxesCombined;
        const action = failedDepth === depth ? "Retry" : savedDepth ? "Switch to" : "Start";
        return (
          <button
            key={depth}
            type="button"
            disabled={!side || quotaReached}
            onClick={() => side && !quotaReached && onStart(depth, side)}
            className={`group block w-full cursor-pointer rounded-xl border p-3 text-left transition-colors focus-visible:outline-gold disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-elevated ${
              advanced
                ? "border-gold/30 bg-gold/5 hover:bg-gold/10"
                : "border-purple/30 bg-purple/5 hover:bg-purple/10"
            }`}
          >
            <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
              <Icon size={15} aria-hidden className={advanced ? "text-gold" : "text-purple"} />
              {action} {reviewName(depth)} Review
              <span className="order-last w-full text-xs text-muted">Depth {depth}</span>
              <ArrowRight size={14} aria-hidden className="ml-auto" />
            </span>
            <span className="mt-1.5 block text-xs leading-relaxed text-muted">
              {advanced
                ? "Searches four levels deeper for complex positions. Longer games and slower devices take more time."
                : "Get a faster review of your accuracy, mistakes and key moves."}
            </span>
          </button>
        );
      })}
      {!advancedLocked && <p className="px-1 text-xs leading-relaxed text-muted">
        {savedDepth
          ? "Your saved review stays available until the new one finishes and replaces it."
          : "You can upgrade Basic to Advanced later. Only one review is saved per game."}
      </p>}
    </details>
  );
}
