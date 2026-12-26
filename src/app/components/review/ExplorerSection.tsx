"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

interface Props {
  title: string;
  description: string;
  score?: number | null;
  scoreLabel?: string;
  accent?: "gold" | "purple";
  children: ReactNode;
}

export default function ExplorerSection({
  title, description, score, scoreLabel = "Game average", accent = "purple", children,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h3>
        <button
          type="button"
          className="group flex w-full cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          aria-expanded={expanded}
          aria-controls={contentId}
          aria-label={`${expanded ? "Collapse" : "Expand"} ${title}`}
          onClick={() => setExpanded(current => !current)}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">{title}</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">{description}</span>
            {score != null && (
              <span className="mt-3 block h-2 overflow-hidden rounded-full bg-foreground/10">
                <span className={`block h-full rounded-full ${accent === "gold" ? "bg-gold" : "bg-purple"}`}
                  style={{ width: `${score}%` }} />
              </span>
            )}
          </span>
          {score != null && (
            <span className="max-w-20 text-right sm:max-w-none">
              <span className="block text-2xl font-semibold tabular-nums text-foreground sm:text-3xl">{score}%</span>
              <span className="block text-xs text-muted">{scoreLabel}</span>
            </span>
          )}
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted group-hover:bg-foreground/10 group-hover:text-foreground">
            <Chevron size={20} aria-hidden="true" />
          </span>
        </button>
      </h3>
      <div id={contentId} hidden={!expanded} className="mt-5 border-t border-border">
        {expanded && children}
      </div>
    </section>
  );
}
