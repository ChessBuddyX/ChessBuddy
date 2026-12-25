import { ArrowRight, ChartNoAxesCombined, Sparkles } from "lucide-react";
import {
  ADVANCED_REVIEW_DEPTH,
  REVIEW_DEPTHS,
  reviewName,
  type ReviewDepth,
} from "@/backend/lib/game-review/config";

interface ReviewOptionsProps {
  savedDepth?: number;
  failedDepth?: ReviewDepth;
  onStart: (depth: ReviewDepth) => void;
}

export default function ReviewOptions({ savedDepth, failedDepth, onStart }: ReviewOptionsProps) {
  return (
    <section aria-label="Review options" className="space-y-2">
      {!savedDepth && (
        <h3 className="text-sm font-semibold text-foreground">Choose a game review</h3>
      )}
      {REVIEW_DEPTHS.filter((depth) => depth !== savedDepth).map((depth) => {
        const advanced = depth === ADVANCED_REVIEW_DEPTH;
        const Icon = advanced ? Sparkles : ChartNoAxesCombined;
        const action = failedDepth === depth ? "Retry" : savedDepth ? "Switch to" : "Start";
        return (
          <button
            key={depth}
            type="button"
            onClick={() => onStart(depth)}
            className={`group block w-full cursor-pointer rounded-xl border p-3 text-left transition-colors focus-visible:outline-gold ${
              advanced
                ? "border-gold/30 bg-gold/5 hover:bg-gold/10"
                : "border-purple/30 bg-purple/5 hover:bg-purple/10"
            }`}
          >
            <span className="flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
              <Icon size={15} aria-hidden className={advanced ? "text-gold" : "text-purple"} />
              {action} {reviewName(depth)} Review
              <span className="font-mono text-[11px] text-muted">Depth {depth}</span>
              <ArrowRight size={14} aria-hidden className="ml-auto" />
            </span>
            <span className="mt-1.5 block text-xs leading-relaxed text-muted">
              {advanced
                ? "Takes longer, but Stockfish searches deeper for the most thorough analysis."
                : "Get a faster review of your accuracy, mistakes and key moves."}
            </span>
          </button>
        );
      })}
      <p className="px-1 text-[11px] leading-relaxed text-muted">
        {savedDepth
          ? "Your saved review stays available until the new one finishes and replaces it."
          : "You can switch later. Only one review is saved per game."}
      </p>
    </section>
  );
}
