"use client";

import { useState, type CSSProperties } from "react";

export interface EngineLine {
  multipv: number;
  move: string;
  pv: string;
  evaluation: number;
  mate?: number | null;
}

interface EngineLinesProps {
  lines?: (EngineLine | null | undefined)[];
  title?: string;
  depth?: number;
  isAnalyzing?: boolean;
  onSelectMove?: (line: EngineLine) => void;
  onPlayLine?: (moves: string[]) => boolean;
  className?: string;
  collapsible?: boolean;
}

function formatEvaluation(evaluation: number, mate?: number | null): string {
  if (mate !== undefined && mate !== null) {
    return `${mate > 0 ? "+" : mate < 0 ? "-" : ""}M${Math.abs(mate)}`;
  }

  if (!Number.isFinite(evaluation) || Math.abs(evaluation) < 0.005) {
    return "0.00";
  }

  return `${evaluation > 0 ? "+" : ""}${evaluation.toFixed(2)}`;
}

function getEvalBadgeStyle(
  evaluation: number,
  mate?: number | null,
): CSSProperties {
  const safeEval = Number.isFinite(evaluation) ? evaluation : 0;
  const isMate = mate !== undefined && mate !== null;
  const isWhiteAdvantage = isMate ? mate > 0 : safeEval > 0.005;
  const isEqual = !isMate && Math.abs(safeEval) <= 0.005;

  if (isMate) {
    return isWhiteAdvantage
      ? {
          backgroundColor: "var(--gold)",
          color: "var(--primary-foreground)",
          borderColor: "color-mix(in srgb, var(--gold) 75%, transparent)",
        }
      : {
          backgroundColor: "var(--surface-elevated)",
          color: "var(--purple)",
          borderColor: "color-mix(in srgb, var(--purple) 55%, transparent)",
        };
  }

  if (isEqual) {
    return {
      backgroundColor: "var(--surface-elevated)",
      color: "var(--muted)",
      borderColor: "var(--border)",
    };
  }

  if (isWhiteAdvantage) {
    return {
      backgroundColor: "var(--cream)",
      color: "var(--primary-foreground)",
      borderColor: "color-mix(in srgb, var(--gold-soft) 55%, transparent)",
    };
  }

  return {
    backgroundColor: "var(--background)",
    color: "var(--purple)",
    borderColor: "color-mix(in srgb, var(--purple) 32%, var(--border))",
  };
}

function getContinuation(move: string, pv: string): string {
  const trimmedPv = pv.trim();
  const trimmedMove = move.trim();

  if (!trimmedPv || trimmedPv === trimmedMove) return "";

  if (trimmedPv.startsWith(`${trimmedMove} `)) {
    return trimmedPv.slice(trimmedMove.length + 1).trim();
  }

  return trimmedPv;
}

function isValidEngineLine(
  line: EngineLine | null | undefined,
): line is EngineLine {
  return (
    line !== null &&
    line !== undefined &&
    typeof line.multipv === "number" &&
    typeof line.move === "string" &&
    typeof line.pv === "string" &&
    typeof line.evaluation === "number"
  );
}

export default function EngineLines({
  lines,
  title = "Engine Lines",
  depth,
  isAnalyzing = false,
  onSelectMove,
  onPlayLine,
  className = "rounded-2xl border border-border bg-surface",
  collapsible = true,
}: EngineLinesProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [failedLine, setFailedLine] = useState("");

  const sortedLines = (lines ?? [])
    .filter(isValidEngineLine)
    .sort((a, b) => a.multipv - b.multipv);

  return (
    <section
      aria-label={title}
      className={`overflow-hidden text-foreground ${className}`}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-2 border-b border-border bg-background/45 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full ${
              isAnalyzing
                ? "animate-pulse bg-green shadow-[0_0_10px_var(--green)]"
                : "bg-purple shadow-[0_0_8px_var(--purple)]"
            }`}
          />

          <h2 className="truncate text-xs font-semibold tracking-wide text-cream">
            {title}
          </h2>

          {depth !== undefined && (
            <span className="rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted tabular-nums">
              d{depth}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-purple/25 bg-purple/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-purple">
            {sortedLines.length} {sortedLines.length === 1 ? "LINE" : "LINES"}
          </span>

          {collapsible && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={
                collapsed ? "Expand engine lines" : "Collapse engine lines"
              }
              className="flex size-6 cursor-pointer items-center justify-center rounded-md border border-border bg-surface-elevated text-xs text-muted transition-colors hover:border-purple/40 hover:text-foreground"
            >
              {collapsed ? "+" : "−"}
            </button>
          )}
        </div>
      </header>

      {/* Candidate lines list */}
      {!collapsed && (
        <div data-engine-lines className="divide-y divide-border/50">
          {sortedLines.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-muted">
              {isAnalyzing ? (
                <div role="status" className="space-y-2 text-left">
                  <span>Analysing the position…</span>
                  <div className="h-3 animate-pulse rounded bg-surface-elevated" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-surface-elevated" />
                </div>
              ) : (
                "No engine lines available for this position."
              )}
            </div>
          ) : (
            sortedLines.map((line) => {
              const isBest = line.multipv === 1;

              const evalText = formatEvaluation(line.evaluation, line.mate);

              const continuation = getContinuation(line.move, line.pv);

              const rowContent = (
                <>
                  {/* Left rank indicator */}
                  <span
                    className={`inline-flex h-5 w-6 shrink-0 items-center justify-center rounded border font-mono text-[10px] font-bold tabular-nums ${
                      isBest
                        ? "border-gold/40 bg-gold/15 text-gold"
                        : "border-border bg-surface-elevated text-muted"
                    }`}
                  >
                    #{line.multipv}
                  </span>

                  {/* Evaluation pill */}
                  <span
                    data-evaluation={isBest ? "best" : "alternative"}
                    className="inline-flex h-5 min-w-13 shrink-0 items-center justify-center rounded border px-1.5 font-mono text-[11px] font-bold tabular-nums"
                    style={getEvalBadgeStyle(line.evaluation, line.mate)}
                  >
                    {evalText}
                  </span>

                  {onPlayLine ? (
                    <div className="flex min-w-0 flex-1 overflow-x-auto font-mono text-xs [scrollbar-width:thin]">
                      {line.pv.trim().split(/\s+/).map((uci, index, moves) => (
                        <button type="button" key={index}
                          title={`Play through ${uci}`}
                          className={`min-h-8 shrink-0 cursor-pointer rounded px-1 hover:bg-purple/15 hover:text-purple focus-visible:outline-offset-[-2px] ${index ? "text-muted" : "font-bold text-cream"}`}
                          onClick={() => setFailedLine(onPlayLine(moves.slice(0, index + 1)) ? "" : line.pv)}>
                          {uci}
                        </button>
                      ))}
                    </div>
                  ) : <>
                  <span
                    className={`shrink-0 font-mono text-xs font-bold ${
                      isBest ? "text-gold-soft" : "text-cream"
                    }`}
                  >
                    {line.move}
                  </span>

                  {/* Principal variation continuation */}
                  {continuation && (
                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
                      {continuation}
                    </span>
                  )}
                  </>}
                </>
              );

              const rowClass = `group flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition-colors ${
                isBest ? "bg-surface-elevated/45" : "bg-transparent"
              } ${
                onSelectMove
                  ? "cursor-pointer hover:bg-surface-elevated/85"
                  : "hover:bg-surface-elevated/60"
              }`;

              if (onSelectMove && !onPlayLine) {
                return (
                  <button
                    key={`${line.multipv}-${line.move}`}
                    type="button"
                    onClick={() => onSelectMove(line)}
                    title={line.pv}
                    className={rowClass}
                  >
                    {rowContent}
                  </button>
                );
              }

              return (
                <div
                  key={`${line.multipv}-${line.move}`}
                  title={line.pv}
                  className={rowClass}
                >
                  {rowContent}
                </div>
              );
            })
          )}
        </div>
      )}
      {failedLine && sortedLines.some(line => line.pv === failedLine) && (
        <p role="alert" className="p-2 text-xs text-muted">This continuation can’t be played from here.</p>
      )}
    </section>
  );
}
