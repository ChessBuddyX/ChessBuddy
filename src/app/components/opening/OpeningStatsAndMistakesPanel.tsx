"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  BarChart3,
  Cpu,
  LoaderCircle,
  Swords,
} from "lucide-react";

import type { MoveAccuracy } from "@/app/components/chess/ChessBoard";
import type { Classification } from "@/app/hooks/chess/useMoveClassification";
import type { AnalyzedPopularMove } from "@/app/hooks/openings/useOpeningMistakeAnalysis";
import type {
  OpeningExplorerData,
  OpeningExplorerSource,
} from "@/types/opening-explorer";

interface OpeningStatsAndMistakesPanelProps {
  openingName: string;
  explorerFen: string;
  source: OpeningExplorerSource;
  onSourceChange: (source: OpeningExplorerSource) => void;
  explorerData: OpeningExplorerData | null;
  explorerStatus: "idle" | "loading" | "success" | "error";
  explorerError: string | null;
  onPreviewExplorerMove: (
    uci: string,
    accuracy?: MoveAccuracy,
    bestArrow?: string,
  ) => void;
  mistakeAnalysis: {
    scanning: boolean;
    progress: { done: number; total: number };
    scannedFen: string | null;
    baseBestMoveSan: string | null;
    baseBestMoveUci: string | null;
    baseEval: number;
    results: AnalyzedPopularMove[];
    error: string | null;
    runScan: () => void;
    cancelScan: () => void;
  };
  onTrainDetectedTrap: (move: AnalyzedPopularMove) => void;
}

const CLASSIFICATION_MAP: Record<Classification, MoveAccuracy> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

const CLASSIFICATION_BADGE: Record<Classification, string> = {
  brilliant: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
  great: "border-blue/40 bg-blue/10 text-blue",
  best: "border-green/40 bg-green/10 text-green",
  book: "border-gold/40 bg-gold/10 text-gold",
  good: "border-green/30 bg-green/5 text-green",
  inaccuracy: "border-gold/45 bg-gold/15 text-gold",
  mistake: "border-orange-400/45 bg-orange-400/15 text-orange-300",
  blunder: "border-red-400/45 bg-red-400/15 text-red-300",
};

function formatCompact(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function pct(value: number, total: number) {
  return total ? (value / total) * 100 : 0;
}

export default function OpeningStatsAndMistakesPanel({
  openingName,
  explorerFen,
  source,
  onSourceChange,
  explorerData,
  explorerStatus,
  explorerError,
  onPreviewExplorerMove,
  mistakeAnalysis,
  onTrainDetectedTrap,
}: OpeningStatsAndMistakesPanelProps) {
  const totalGames = explorerData
    ? explorerData.white + explorerData.draws + explorerData.black
    : 0;

  const isScanCurrent = mistakeAnalysis.scannedFen === explorerFen;
  const analyzedByUci = useMemo(() => {
    const map = new Map<string, AnalyzedPopularMove>();
    if (!isScanCurrent) return map;
    for (const item of mistakeAnalysis.results) {
      map.set(item.uci, item);
    }
    return map;
  }, [isScanCurrent, mistakeAnalysis.results]);

  const commonMistakes = useMemo(
    () =>
      isScanCurrent
        ? mistakeAnalysis.results.filter(
            (m) =>
              m.classification === "inaccuracy" ||
              m.classification === "mistake" ||
              m.classification === "blunder" ||
              m.evalLoss >= 0.6,
          )
        : [],
    [isScanCurrent, mistakeAnalysis.results],
  );

  return (
    <div className="space-y-4">
      {/* Popularity Header & Lichess/Masters Source */}
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-purple">
              <BarChart3 size={16} />
              <span className="text-xs font-bold uppercase tracking-widest">
                Popularity &amp; Common Mistakes
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Top 10 popular continuations in {openingName} via Lichess Opening
              Explorer + Stockfish evaluation loss scan.
            </p>
          </div>

          <div
            role="group"
            aria-label="Opening explorer source"
            className="inline-flex rounded-lg border border-border bg-background p-0.5"
          >
            {(["lichess", "masters"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={source === item}
                onClick={() => onSourceChange(item)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                  source === item
                    ? "bg-primary text-primary-foreground"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Explorer Summary */}
        {explorerStatus === "loading" && (
          <div
            role="status"
            className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-border bg-background/50 py-6 text-xs text-muted"
          >
            <LoaderCircle size={15} className="animate-spin text-purple" />
            Loading opening statistics…
          </div>
        )}

        {explorerStatus === "error" && (
          <div className="mt-4 rounded-xl border border-gold/30 bg-surface-elevated p-3 text-xs text-gold-soft">
            {explorerError ?? "Unable to load explorer statistics."}
          </div>
        )}

        {explorerStatus === "success" && explorerData && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Total Games Recorded
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-bold text-gold-soft tabular-nums">
                    {formatCompact(totalGames)}
                  </p>
                </div>

                {explorerData.opening && (
                  <span className="rounded-full border border-purple/30 bg-purple/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-purple">
                    {explorerData.opening.eco}
                  </span>
                )}
              </div>

              <div className="mt-3">
                <div className="mb-1 flex justify-between font-mono text-xs tabular-nums">
                  <span className="font-semibold text-cream">
                    White {pct(explorerData.white, totalGames).toFixed(1)}%
                  </span>
                  <span className="text-muted">
                    Draws {pct(explorerData.draws, totalGames).toFixed(1)}%
                  </span>
                  <span className="font-semibold text-purple">
                    Black {pct(explorerData.black, totalGames).toFixed(1)}%
                  </span>
                </div>

                <div className="flex h-2 overflow-hidden rounded-full border border-border bg-background">
                  <div
                    className="bg-cream"
                    style={{
                      width: `${pct(explorerData.white, totalGames)}%`,
                    }}
                  />
                  <div
                    className="bg-muted/55"
                    style={{
                      width: `${pct(explorerData.draws, totalGames)}%`,
                    }}
                  />
                  <div
                    className="bg-background"
                    style={{
                      width: `${pct(explorerData.black, totalGames)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Stockfish Scan Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple/25 bg-purple/5 p-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Cpu size={14} className="text-purple" />
                  Stockfish Mistake Scanner (Top {explorerData.moves.length})
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {mistakeAnalysis.scanning
                    ? `Evaluating popular moves (${mistakeAnalysis.progress.done}/${mistakeAnalysis.progress.total})...`
                    : isScanCurrent && mistakeAnalysis.baseBestMoveSan
                      ? `Engine best: ${mistakeAnalysis.baseBestMoveSan} (${mistakeAnalysis.baseEval >= 0 ? "+" : ""}${mistakeAnalysis.baseEval.toFixed(2)})`
                      : "Compare popular moves against Stockfish to expose common mistakes."}
                </p>
              </div>

              {mistakeAnalysis.scanning ? (
                <button
                  type="button"
                  onClick={mistakeAnalysis.cancelScan}
                  className="cursor-pointer rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={mistakeAnalysis.runScan}
                  disabled={explorerData.moves.length === 0}
                  className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  {isScanCurrent ? "Re-scan" : "Scan Top 10"}
                </button>
              )}
            </div>

            {mistakeAnalysis.error && (
              <p className="rounded-lg border border-red-400/25 bg-red-400/10 p-2.5 text-xs text-red-300">
                {mistakeAnalysis.error}
              </p>
            )}

            {/* Highlighted Common Mistakes Summary */}
            {commonMistakes.length > 0 && (
              <div className="space-y-2 rounded-xl border border-gold/30 bg-gold/5 p-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-gold">
                  <AlertTriangle size={14} />
                  Frequently Played Mistakes Detected ({commonMistakes.length})
                </p>

                <div className="space-y-2">
                  {commonMistakes.map((mistake) => (
                    <div
                      key={mistake.uci}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cream">
                            {mistake.san}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-semibold uppercase ${
                              CLASSIFICATION_BADGE[mistake.classification]
                            }`}
                          >
                            {mistake.classification}
                          </span>
                          <span className="font-mono text-xs text-red-300 tabular-nums">
                            -{mistake.evalLoss.toFixed(2)} eval loss
                          </span>
                        </div>

                        {mistake.punishmentSan.length > 0 && (
                          <p className="mt-1 wrap-break-word font-mono text-xs text-muted">
                            Punishment: {mistake.punishmentSan.join(" ")}
                          </p>
                        )}
                      </div>

                      {mistake.punishmentUci.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onTrainDetectedTrap(mistake)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-gold/40 bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold hover:bg-gold/25"
                        >
                          <Swords size={12} />
                          Practice Punishment
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top 10 Popular Moves List */}
            <div className="space-y-2">
              {explorerData.moves.map((move, index) => {
                const games = move.white + move.draws + move.black;
                const popPct = pct(games, totalGames);
                const wPct = pct(move.white, games);
                const dPct = pct(move.draws, games);
                const bPct = pct(move.black, games);
                const analyzed = analyzedByUci.get(move.uci);

                return (
                  <button
                    key={move.uci}
                    type="button"
                    onClick={() =>
                      onPreviewExplorerMove(
                        move.uci,
                        analyzed
                          ? CLASSIFICATION_MAP[analyzed.classification]
                          : undefined,
                        analyzed?.punishmentUci[0],
                      )
                    }
                    className="w-full cursor-pointer rounded-xl border border-border bg-background/40 p-3 text-left transition-colors hover:border-purple/40 hover:bg-surface-elevated/70"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted">
                          #{index + 1}
                        </span>
                        <span className="font-mono text-sm font-bold text-cream">
                          {move.san}
                        </span>
                        {analyzed && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${
                              CLASSIFICATION_BADGE[analyzed.classification]
                            }`}
                          >
                            {analyzed.classification}
                            {analyzed.evalLoss > 0.05
                              ? ` (-${analyzed.evalLoss.toFixed(2)})`
                              : ""}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                        <span className="text-muted">
                          {formatCompact(games)} games
                        </span>
                        <span className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-purple">
                          {popPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex h-1.5 overflow-hidden rounded-full border border-border bg-background">
                      <div className="bg-cream" style={{ width: `${wPct}%` }} />
                      <div
                        className="bg-muted/55"
                        style={{ width: `${dPct}%` }}
                      />
                      <div
                        className="bg-background"
                        style={{ width: `${bPct}%` }}
                      />
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span className="font-mono tabular-nums">
                        W {wPct.toFixed(0)}% · D {dPct.toFixed(0)}% · B{" "}
                        {bPct.toFixed(0)}% · Avg {move.averageRating || "—"}
                      </span>
                      {move.opening && (
                        <span className="truncate text-purple/85">
                          {move.opening.name}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
