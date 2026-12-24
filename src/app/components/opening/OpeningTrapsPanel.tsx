"use client";

import {
  CheckCircle2,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from "lucide-react";

import type { OpeningTrap } from "@/backend/lib/openings/openingTraps";

export interface ActiveTrapItem extends OpeningTrap {
  /** Present for dynamic traps generated from Stockfish mistake scans. */
  customStartFen?: string;
  customLastMove?: { from: string; to: string };
  /** Highlights traps aligned with the currently selected variation. */
  matchesVariation?: boolean;
}

interface OpeningTrapsPanelProps {
  openingName: string;
  traps: ActiveTrapItem[];
  activeTrapId: string | null;
  trapStatus: string;
  trapOutcome: "idle" | "playing" | "solved";
  hasWrongMove: boolean;
  isWaitingOpponent: boolean;
  hintLevel: "none" | "piece" | "move";
  solvedTrapIds: string[];
  onStartTrap: (trap: ActiveTrapItem) => void;
  onRetryTrap: () => void;
  onHintTrap: () => void;
  onRevealTrapMove: () => void;
}

export default function OpeningTrapsPanel({
  openingName,
  traps,
  activeTrapId,
  trapStatus,
  trapOutcome,
  hasWrongMove,
  isWaitingOpponent,
  hintLevel,
  solvedTrapIds,
  onStartTrap,
  onRetryTrap,
  onHintTrap,
  onRevealTrapMove,
}: OpeningTrapsPanelProps) {
  const activeTrap = traps.find((t) => t.id === activeTrapId) ?? null;

  return (
    <div className="space-y-4">
      {/* Trap Training Active Card */}
      {activeTrap && (
        <div className="rounded-2xl border border-gold/40 bg-linear-to-br from-gold/10 via-surface to-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-gold">
                Trap Training Active
              </span>
              <h3 className="mt-1 text-base font-bold text-foreground">
                {activeTrap.title}
              </h3>
            </div>

            <span className="rounded-md border border-red-400/30 bg-red-400/10 px-2 py-0.5 font-mono text-xs font-semibold text-red-300">
              Mistake: {activeTrap.opponentMistakeSan}
            </span>
          </div>

          <div className="mt-3 rounded-xl border border-border bg-surface-elevated p-3">
            <p
              className={`text-xs font-medium ${
                trapOutcome === "solved"
                  ? "text-green"
                  : hasWrongMove
                    ? "text-red-400"
                    : hintLevel === "piece"
                      ? "text-purple"
                      : hintLevel === "move"
                        ? "text-gold"
                        : "text-foreground"
              }`}
            >
              {trapStatus}
            </p>
          </div>

          {/* Interactive Trap Controls */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRetryTrap}
              disabled={isWaitingOpponent}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all disabled:opacity-40 ${
                hasWrongMove
                  ? "border-gold/55 bg-gold/15 text-gold hover:bg-gold/25"
                  : "border-border bg-surface-elevated text-cream hover:border-purple/40"
              }`}
            >
              <RotateCcw size={13} />
              {hasWrongMove
                ? "Retry Move"
                : trapOutcome === "solved"
                  ? "Replay Trap"
                  : "Restart"}
            </button>

            {trapOutcome === "playing" && (
              <button
                type="button"
                onClick={onHintTrap}
                disabled={isWaitingOpponent || hintLevel !== "none"}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-purple transition-all hover:border-purple/45 disabled:opacity-40"
              >
                <Lightbulb size={13} />
                Hint
              </button>
            )}

            {trapOutcome === "playing" &&
              !isWaitingOpponent &&
              hintLevel === "piece" && (
                <button
                  type="button"
                  onClick={onRevealTrapMove}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gold/45 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold hover:bg-gold/25"
                >
                  <Eye size={13} />
                  Reveal Move
                </button>
              )}
          </div>

          {/* Post-completion tactical explanation */}
          {trapOutcome === "solved" && (
            <div className="mt-4 rounded-xl border border-green/30 bg-green/5 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-green">
                <Sparkles size={13} />
                Tactical Idea Explained
              </p>

              <p className="mt-1.5 font-mono text-xs text-gold-soft">
                Punishment: {activeTrap.punishmentSan.join(" ")}
              </p>

              <p className="mt-2 text-xs leading-relaxed text-cream/90">
                {activeTrap.explanation}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Trap Identification Catalog */}
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-purple">
            <Swords size={16} />
            <span className="text-xs font-bold uppercase tracking-widest">
              Trap practice
            </span>
          </div>

          <span className="font-mono text-xs text-muted tabular-nums">
            {solvedTrapIds.length}/{traps.length} solved
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Find the strongest reply to a common mistake in {openingName}.
        </p>
      </div>

      {traps.length > 0 && (
        <div aria-hidden className="flex gap-1">
          {traps.map((trap) => (
            <span
              key={trap.id}
              className={`h-1.5 flex-1 rounded-full ${
                solvedTrapIds.includes(trap.id)
                  ? "bg-green"
                  : activeTrapId === trap.id
                    ? "bg-gold"
                    : "bg-surface-elevated"
              }`}
            />
          ))}
        </div>
      )}
      {traps.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 text-center text-xs text-muted">
          Run the Stockfish scan in Stats to detect live tactical blunders in
          popular lines.
        </div>
      ) : (
        <div className="space-y-3">
          {traps.map((trap) => {
            const isActive = trap.id === activeTrapId;
            const isSolved = solvedTrapIds.includes(trap.id);

            return (
              <article
                key={trap.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  isActive
                    ? "border-gold/50 bg-surface-elevated/85"
                    : "border-border bg-surface"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-border bg-background px-2 py-0.5 text-xs font-semibold text-cream">
                        {trap.difficulty}
                      </span>

                      {trap.matchesVariation && (
                        <span className="rounded-full border border-gold/35 bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold">
                          Current Variation
                        </span>
                      )}

                      {isSolved && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-green/30 bg-green/10 px-2 py-0.5 text-xs font-semibold text-green">
                          <CheckCircle2 size={11} />
                          Solved
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-bold text-foreground">
                      {trap.title}
                    </h3>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {trap.motifs.map((motif) => (
                    <span
                      key={motif}
                      className="rounded-full border border-purple/25 bg-purple/10 px-2 py-0.5 text-xs font-medium text-purple"
                    >
                      {motif}
                    </span>
                  ))}
                </div>

                <div className="mt-3 space-y-1.5 rounded-xl border border-border bg-background/50 p-3 text-xs">
                  <p>
                    <span className="text-muted">Opponent Mistake: </span>
                    <span className="font-mono font-bold text-red-300">
                      {trap.opponentMistakeSan}
                    </span>
                  </p>

                  {isSolved || isActive ? (
                    <>
                      <p>
                        <span className="text-muted">Best Punishment: </span>
                        <span className="font-mono font-bold text-gold">
                          {trap.punishmentSan[0]}
                        </span>
                      </p>
                      {trap.matchesVariation && (
                        <span className="rounded-full border border-gold/35 bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold">
                          Current Variation
                        </span>
                      )}

                      {isSolved && (
                        <p className="font-mono text-xs text-cream/90">
                          Sequence: {trap.punishmentSan.join(" ")}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted">
                      Solve the exercise to unlock the full punishment sequence
                      &amp; tactical explanation.
                    </p>
                  )}
                </div>

                {isSolved && (
                  <p className="mt-2.5 text-xs leading-relaxed text-muted">
                    {trap.explanation}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => onStartTrap(trap)}
                  className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Play size={13} />
                  {isActive ? "Restart Trap Exercise" : "Train This Trap"}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
