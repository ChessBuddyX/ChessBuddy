
"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import ChessBoard from "@/app/components/chess/ChessBoard";
import type {
  DevelopmentAnalysis,
  DevelopmentMetricScores,
  DevelopmentSnapshot,
} from "@/types/game-review";

type PlayerColor = "white" | "black";
type MetricKey = keyof DevelopmentMetricScores;

interface DevelopmentExplorerProps {
  analysis: DevelopmentAnalysis;
  color: PlayerColor;
}

interface MetricDefinition {
  key: MetricKey;
  label: string;
  description: string;
}

const METRICS: MetricDefinition[] = [
  {
    key: "minorDevelopment",
    label: "Minor-piece development",
    description:
      "Highlights your surviving knights and bishops. The score considers development away from starting squares, mobility, central influence and safety.",
  },
  {
    key: "kingSafety",
    label: "King safety",
    description:
      "Highlights your king and the squares immediately in front of it. The calculation considers pawn shelter, enemy pressure and the king's file.",
  },
  {
    key: "rookActivity",
    label: "Rook activity",
    description:
      "Highlights your surviving rooks. The calculation considers mobility, open files, seventh-rank activity and safety.",
  },
  {
    key: "queenActivity",
    label: "Queen activity",
    description:
      "Highlights your queen. The calculation considers mobility, central influence, safety and development.",
  },
  {
    key: "moveEfficiency",
    label: "Move efficiency",
    description:
      "Measures useful development moves, repeated piece moves and early queen moves. This metric does not have individual board squares to highlight.",
  },
];

function getMoveLabel(ply: number): string {
  if (ply === 0) return "Starting position";

  const moveNumber = Math.ceil(ply / 2);
  const side = ply % 2 === 1 ? "White" : "Black";

  return `After move ${moveNumber} · ${side}`;
}

function getMetricSquares(
  snapshot: DevelopmentSnapshot,
  key: MetricKey,
): string[] {
  const squares = snapshot.highlightedSquaresByMetric?.[key];

  return Array.isArray(squares) ? squares : [];
}

function MetricTile({
  definition,
  value,
  selected,
  squareCount,
  onSelect,
}: {
  definition: MetricDefinition;
  value: number;
  selected: boolean;
  squareCount: number;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`min-w-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple ${
        selected
          ? "border-purple/70 bg-purple/10"
          : "border-white/10 bg-white/2.5 hover:border-purple/50 hover:bg-white/5"
      }`}
    >
      <span className="block text-[11px] leading-relaxed text-white/55">
        {definition.label}
      </span>

      <span className="mt-1 block text-xl font-semibold tabular-nums text-white">
        {Math.round(value)}%
      </span>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-purple transition-all"
          style={{
            width: `${Math.max(0, Math.min(100, value))}%`,
          }}
        />
      </div>

      <span className="mt-2 block text-[10px] text-purple/90">
        {selected
          ? "Hide highlights"
          : squareCount > 0
            ? `Highlight ${squareCount} squares`
            : "View metric"}
      </span>
    </button>
  );
}

function DevelopmentTimeline({
  snapshots,
  selectedIndex,
  onSelect,
}: {
  snapshots: DevelopmentSnapshot[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  const maxScore = Math.max(
    1,
    ...snapshots.map((snapshot) => snapshot.score),
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Development timeline
          </h4>

          <p className="mt-1 text-xs text-white/45">
            Select any position to load its exact board position.
          </p>
        </div>

        <span className="text-xs text-white/40">
          {snapshots.length} positions
        </span>
      </div>

      <div className="overflow-x-auto pb-3">
        <div className="flex min-w-max items-end gap-2">
          {snapshots.map((snapshot, index) => {
            const selected = index === selectedIndex;

            const height = Math.max(
              8,
              (snapshot.score / maxScore) * 76,
            );

            return (
              <button
                key={`${snapshot.nodeId}-${snapshot.ply}`}
                type="button"
                onClick={() => onSelect(index)}
                aria-label={`Select ${getMoveLabel(snapshot.ply)}, development ${Math.round(snapshot.score)} percent`}
                aria-pressed={selected}
                title={`${getMoveLabel(snapshot.ply)} · ${Math.round(snapshot.score)}%`}
                className="group flex w-9 flex-col items-center gap-2 rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple"
              >
                <span
                  className={`text-[9px] tabular-nums ${
                    selected ? "text-purple" : "text-white/35"
                  }`}
                >
                  {Math.round(snapshot.score)}
                </span>

                <span
                  className={`flex h-20 w-full items-end overflow-hidden rounded-t-sm bg-white/6 ${
                    selected ? "ring-1 ring-purple/70" : ""
                  }`}
                >
                  <span
                    className={`block w-full rounded-t-sm transition-colors ${
                      selected
                        ? "bg-purple"
                        : "bg-purple/55 group-hover:bg-purple"
                    }`}
                    style={{ height: `${height}px` }}
                  />
                </span>

                <span
                  className={`text-[9px] ${
                    selected
                      ? "font-semibold text-purple"
                      : "text-white/35"
                  }`}
                >
                  {snapshot.ply === 0
                    ? "Start"
                    : `M${Math.ceil(snapshot.ply / 2)}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function DevelopmentExplorer({
  analysis,
  color,
}: DevelopmentExplorerProps) {
  const snapshots = useMemo(
    () =>
      (analysis.timeline ?? []).filter(
        (snapshot) =>
          typeof snapshot.fen === "string" &&
          snapshot.fen.length > 0,
      ),
    [analysis.timeline],
  );

  // The board initially displays the latest available game position.
  const [selectedIndex, setSelectedIndex] = useState(
    Math.max(0, snapshots.length - 1),
  );

  // Metric selection and timeline selection are deliberately separate.
  const [selectedMetric, setSelectedMetric] =
    useState<MetricKey | null>("minorDevelopment");

  const [isCollapsed, setIsCollapsed] = useState(false);

  const selectedSnapshot = snapshots[selectedIndex] ?? null;

  const highlightedSquares = useMemo(() => {
    if (!selectedSnapshot || !selectedMetric) return [];

    return getMetricSquares(selectedSnapshot, selectedMetric);
  }, [selectedSnapshot, selectedMetric]);

  const selectedDefinition =
    METRICS.find((metric) => metric.key === selectedMetric) ?? null;

  const averageScore = Math.round(
    Math.max(0, Math.min(100, analysis.score)),
  );

  if (snapshots.length === 0) {
    return (
      <section className="rounded-2xl border border-white/10 bg-[#151020] p-5">
        <h3 className="text-base font-semibold text-white">
          Development Explorer
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-white/55">
          No Development timeline is available in this review.
          Run a new game review with the updated analysis version
          to generate the complete timeline and metric-specific
          board highlights.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#151020] p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-white">
            Development Explorer
          </h3>

          <p className="mt-1 text-xs leading-relaxed text-white/45">
            Explore piece development, king safety, rook and queen
            activity throughout the game.
          </p>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-purple transition-all"
              style={{ width: `${averageScore}%` }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <span className="text-3xl font-semibold tabular-nums text-white">
              {averageScore}%
            </span>

            <p className="text-[10px] text-white/40">
              Game average
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCollapsed((current) => !current)}
            aria-expanded={!isCollapsed}
            aria-controls="development-explorer-content"
            aria-label={
              isCollapsed
                ? "Expand Development Explorer"
                : "Collapse Development Explorer"
            }
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            {isCollapsed ? (
              <ChevronRight size={20} />
            ) : (
              <ChevronDown size={20} />
            )}
          </button>
        </div>
      </header>

      {!isCollapsed && (
        <div
          id="development-explorer-content"
          className="mt-5 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* LEFT: CHESSBOARD */}
            <div className="min-w-0 rounded-xl border border-white/10 bg-black/10 p-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Selected board position
                  </p>

                  <p className="mt-1 text-xs text-white/45">
                    {getMoveLabel(selectedSnapshot?.ply ?? 0)}
                  </p>
                </div>

                <span className="rounded-md border border-purple/30 bg-purple/10 px-2 py-1 text-[10px] text-purple">
                  {color === "white"
                    ? "White's perspective"
                    : "Black's perspective"}
                </span>
              </div>

              {selectedSnapshot && (
                <ChessBoard
                  position={selectedSnapshot.fen}
                  boardOrientation={color}
                  isDraggable={false}
                  highlightedSquares={highlightedSquares}
                  highlightColor="#facc15"
                  className="mx-auto w-full max-w-130"
                />
              )}

              <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] text-white/50">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-purple/80" />
                  Selected metric
                </span>

                <span>
                  {highlightedSquares.length} highlighted squares
                </span>
              </div>
            </div>

            {/* RIGHT: DEVELOPMENT METRICS */}
            <div className="min-w-0 space-y-4">
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    Development dimensions
                  </h4>

                  <span className="text-[10px] text-white/40">
                    {selectedSnapshot
                      ? getMoveLabel(selectedSnapshot.ply)
                      : ""}
                  </span>
                </div>

                <p className="mb-3 text-xs leading-relaxed text-white/45">
                  Choose a metric to see exactly which pieces or
                  squares contribute to that calculation. Selecting
                  a metric will not change the current board position.
                </p>

                {selectedSnapshot && (
                  <div className="grid grid-cols-2 gap-2">
                    {METRICS.map((metric) => {
                      const squares = getMetricSquares(
                        selectedSnapshot,
                        metric.key,
                      );

                      return (
                        <MetricTile
                          key={metric.key}
                          definition={metric}
                          value={selectedSnapshot[metric.key]}
                          selected={selectedMetric === metric.key}
                          squareCount={squares.length}
                          onSelect={() =>
                            setSelectedMetric((current) =>
                              current === metric.key
                                ? null
                                : metric.key,
                            )
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedDefinition && (
                <div className="rounded-xl border border-purple/25 bg-purple/6 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white">
                      {selectedDefinition.label}
                    </h4>

                    <span className="rounded-md bg-purple/15 px-2 py-1 text-xs font-semibold tabular-nums text-purple">
                      {highlightedSquares.length}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-white/65">
                    {selectedDefinition.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {highlightedSquares.length > 0 ? (
                      highlightedSquares.map((square) => (
                        <span
                          key={square}
                          className="rounded-md border border-purple/25 bg-purple/10 px-2 py-1 font-mono text-[10px] text-purple"
                        >
                          {square}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-white/40">
                        {selectedMetric === "moveEfficiency"
                          ? "Move efficiency is based on move history, so it has no individual squares to highlight."
                          : "No matching squares were recorded for this metric in the selected position."}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {selectedSnapshot && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/5 bg-white/3 p-3">
                    <p className="text-[11px] text-white/45">
                      Minor pieces developed
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {selectedSnapshot.minorPiecesDeveloped}/
                      {selectedSnapshot.minorPiecesAvailable}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/5 bg-white/3 p-3">
                    <p className="text-[11px] text-white/45">
                      Castled
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {selectedSnapshot.castled ? "Yes" : "No"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/5 bg-white/3 p-3">
                    <p className="text-[11px] text-white/45">
                      Rooks connected
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {selectedSnapshot.rooksConnected ? "Yes" : "No"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/5 bg-white/3 p-3">
                    <p className="text-[11px] text-white/45">
                      Repeated piece moves
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {selectedSnapshot.repeatedPieceMoves}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* FULL-WIDTH TIMELINE */}
          <div className="border-t border-white/10 pt-4">
            <DevelopmentTimeline
              snapshots={snapshots}
              selectedIndex={selectedIndex}
              onSelect={setSelectedIndex}
            />

            <p className="mt-2 text-[10px] leading-relaxed text-white/35">
              The timeline contains the starting position and every
              subsequent mainline position. Metric values above describe
              the selected position, not the entire game.
            </p>
          </div>

          {analysis.completed && (
            <p className="text-[11px] leading-relaxed text-white/40">
              All surviving minor pieces reached the development
              threshold by{" "}
              {analysis.completionPly === null
                ? "an unrecorded position"
                : `move ${Math.ceil(analysis.completionPly / 2)}`}
              .
            </p>
          )}
        </div>
      )}
    </section>
  );
}
