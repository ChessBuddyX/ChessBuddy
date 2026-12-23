
"use client";

import { useMemo, useState } from "react";

import ChessBoard from "@/app/components/chess/ChessBoard";
import { ChevronDown, ChevronRight } from "lucide-react";
import type {
  SpaceControlAnalysis,
  SpaceControlEvidence,
  SpaceControlSnapshot,
} from "@/types/game-review";

type PlayerColor = "white" | "black";
type EvidenceKey = keyof SpaceControlEvidence;

interface SpaceControlExplorerProps {
  analysis: SpaceControlAnalysis;
  color: PlayerColor;
}

interface EvidenceDefinition {
  key: EvidenceKey;
  label: string;
  description: string;
}

const EVIDENCE_DEFINITIONS: EvidenceDefinition[] = [
  {
    key: "controlledSquares",
    label: "Controlled squares",
    description:
      "Squares attacked by at least one of your pieces. This shows the board area your pieces influence, including squares occupied by pieces.",
  },
  {
    key: "stableSquares",
    label: "Stable squares",
    description:
      "Controlled squares where your side has more attackers than the opponent. This is an approximate measure of control strength, not a guarantee that a square is safe to occupy.",
  },
  {
    key: "contestedSquares",
    label: "Contested squares",
    description:
      "Squares attacked by both sides. These are areas where the two sides are competing for influence.",
  },
  {
    key: "unstableFriendlyPieces",
    label: "Unstable friendly pieces",
    description:
      "Your non-king pieces that are attacked by the opponent and have no greater number of friendly defenders. Check the board before deciding whether they are actually in danger.",
  },
  {
    key: "defendedFriendlyPieces",
    label: "Defended friendly pieces",
    description:
      "Your non-king pieces protected by at least one other friendly piece.",
  },
  {
    key: "attackedFriendlyPieces",
    label: "Attacked friendly pieces",
    description:
      "Your non-king pieces currently attacked by at least one opposing piece.",
  },
  {
    key: "connectedPiecePairs",
    label: "Connected piece pairs",
    description:
      "Pairs of friendly pieces that defend one another or share at least two attacked squares. This is a geometric coordination heuristic.",
  },
  {
    key: "isolatedPieces",
    label: "Pieces without a connection",
    description:
      "Your non-king pieces that were not identified as part of a coordination pair by this heuristic. It does not necessarily mean the piece is badly placed.",
  },
  {
    key: "advancedPawns",
    label: "Advanced pawns",
    description:
      "Your pawns that have advanced to rank four or beyond for White, or rank five or beyond for Black.",
  },
  {
    key: "supportedAdvancedPawns",
    label: "Supported advanced pawns",
    description:
      "Advanced pawns protected by at least one friendly pawn.",
  },
  {
    key: "unsupportedAdvancedPawns",
    label: "Unsupported advanced pawns",
    description:
      "Advanced pawns without pawn support. Other pieces may still defend them.",
  },
  {
    key: "passedPawns",
    label: "Passed pawns",
    description:
      "Pawns with no opposing pawn on the same or an adjacent file ahead of them. Other pieces may still block or stop them.",
  },
  {
    key: "pressuredOpponentPieces",
    label: "Pressured opponent pieces",
    description:
      "Opposing non-king pieces attacked by at least one of your pieces. Being attacked does not automatically mean a piece is lost.",
  },
];

function getEvidenceSquares(
  evidence: SpaceControlEvidence,
  key: EvidenceKey,
): string[] {
  switch (key) {
    case "connectedPiecePairs":
      return Array.from(
        new Set(
          evidence.connectedPiecePairs.flatMap((pair) => [
            pair.firstSquare,
            pair.secondSquare,
          ]),
        ),
      );

    case "controlledSquares":
      return evidence.controlledSquares;
    case "stableSquares":
      return evidence.stableSquares;
    case "contestedSquares":
      return evidence.contestedSquares;
    case "unstableFriendlyPieces":
      return evidence.unstableFriendlyPieces;
    case "defendedFriendlyPieces":
      return evidence.defendedFriendlyPieces;
    case "attackedFriendlyPieces":
      return evidence.attackedFriendlyPieces;
    case "isolatedPieces":
      return evidence.isolatedPieces;
    case "advancedPawns":
      return evidence.advancedPawns;
    case "supportedAdvancedPawns":
      return evidence.supportedAdvancedPawns;
    case "unsupportedAdvancedPawns":
      return evidence.unsupportedAdvancedPawns;
    case "passedPawns":
      return evidence.passedPawns;
    case "pressuredOpponentPieces":
      return evidence.pressuredOpponentPieces;
  }
}
function getMoveLabel(ply: number): string {
  if (ply === 0) return "Starting position";

  const moveNumber = Math.ceil(ply / 2);
  const side = ply % 2 === 1 ? "White" : "Black";

  return `Move ${moveNumber} · ${side}`;
}

function getEvidenceCount(
  evidence: SpaceControlEvidence,
  key: EvidenceKey,
): number {
  return evidence[key].length;
}

function EvidenceTile({
  definition,
  evidence,
  selected,
  onSelect,
}: {
  definition: EvidenceDefinition;
  evidence: SpaceControlEvidence;
  selected: boolean;
  onSelect: () => void;
}) {
  const count = getEvidenceCount(evidence, definition.key);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`min-w-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold cursor-pointer ${
        selected
          ? "border-gold/70 bg-gold/10"
          : "border-white/10 bg-white/2.5 hover:border-purple/50 hover:bg-white/5"
      }`}
    >
      <span className="block text-[11px] leading-relaxed text-white/55">
        {definition.label}
      </span>

      <span className="mt-1 block text-lg font-semibold tabular-nums text-white">
        {count}
      </span>

      <span className="mt-1 block text-[10px] text-purple/90">
        {selected ? "Showing on board" : "Click to highlight"}
      </span>
    </button>
  );
}

function Timeline({
  snapshots,
  selectedIndex,
  onSelect,
}: {
  snapshots: SpaceControlSnapshot[];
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
          <h3 className="text-sm font-semibold text-white">
            Space Control over the game
          </h3>
          <p className="mt-1 text-xs text-white/45">
            Select a position to inspect its board and evidence.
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
                aria-label={`Select ${getMoveLabel(snapshot.ply)}, Space Control ${Math.round(snapshot.score)} percent`}
                aria-pressed={selected}
                className="group flex w-9 flex-col items-center gap-2 rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                title={`${getMoveLabel(snapshot.ply)} · ${Math.round(snapshot.score)}%`}
              >
                <span
                  className={`text-[9px] tabular-nums ${
                    selected ? "text-gold" : "text-white/35"
                  }`}
                >
                  {Math.round(snapshot.score)}
                </span>

                <span
                  className={`flex h-20 w-full items-end overflow-hidden rounded-t-sm bg-white/6 ${
                    selected ? "ring-1 ring-gold/70" : ""
                  }`}
                >
                  <span
                    className={`block w-full rounded-t-sm transition-colors ${
                      selected
                        ? "bg-gold"
                        : "bg-purple/75 group-hover:bg-purple"
                    }`}
                    style={{ height: `${height}px` }}
                  />
                </span>

                <span
                  className={`text-[9px] ${
                    selected ? "font-semibold text-gold" : "text-white/35"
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

export default function SpaceControlExplorer({
  analysis,
  color,
}: SpaceControlExplorerProps) {
  const snapshots = useMemo(
    () =>
      analysis.timeline.filter(
        (snapshot) =>
          typeof snapshot.fen === "string" &&
          snapshot.fen.length > 0 &&
          snapshot.evidence !== undefined,
      ),
    [analysis.timeline],
  );

  const [selectedIndex, setSelectedIndex] = useState(
    Math.max(0, snapshots.length - 1),
  );

  const [selectedEvidence, setSelectedEvidence] =
    useState<EvidenceKey | null>("controlledSquares");
  const [isCollapsed, setIsCollapsed] = useState(false);

  const selectedSnapshot = snapshots[selectedIndex] ?? null;

  const highlightedSquares = useMemo(() => {
    if (!selectedSnapshot || selectedEvidence === null) return [];

    return getEvidenceSquares(
      selectedSnapshot.evidence,
      selectedEvidence,
    );
  }, [selectedSnapshot, selectedEvidence]);

  const selectedDefinition = EVIDENCE_DEFINITIONS.find(
    (definition) => definition.key === selectedEvidence,
  ) ?? null;

  const averageScore = Math.round(
    Math.max(0, Math.min(100, analysis.score)),
  );

  if (snapshots.length === 0) {
    return (
      <section className="rounded-2xl border border-white/10 bg-[#151020] p-5">
        <h3 className="text-base font-semibold text-white">
          Space Control Explorer
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-white/55">
          This saved review contains summary scores, but not the
          position evidence required for board highlights. Run a new
          game review with the updated analysis version to enable the
          interactive board.
        </p>
      </section>
    );
  }

 return (
  <section className="rounded-2xl border border-white/10 bg-[#151020] p-4 sm:p-5">
    {/* Explorer header */}
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-white">
          Space Control Explorer
        </h3>

        <p className="mt-1 text-xs leading-relaxed text-white/45">
          Explore the squares and pieces behind this player&apos;s
          Space Control score.
        </p>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gold transition-all"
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
  aria-controls="space-control-explorer-content"
  aria-label={isCollapsed ? "Expand Space Control Explorer" : "Collapse Space Control Explorer"}
  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
>
  {isCollapsed ? (
    <ChevronRight size={20} />
  ) : (
    <ChevronDown size={20} />
  )}
</button>
      </div>
    </header>

    {/* Collapsible explorer content */}
    {!isCollapsed && (
      <div
        id="space-control-explorer-content"
        className="mt-5 space-y-5"
      >
        {/* Board and evidence */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Chessboard */}
          <div className="min-w-0 rounded-xl border space-y-2.5 border-white/10 bg-black/10 p-3">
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
            {/* Selected evidence description */}
            {selectedDefinition && (
              <div className="rounded-xl border border-gold/25 bg-gold/6 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    {selectedDefinition.label}
                  </h4>

                  <span className="rounded-md bg-gold/15 px-2 py-1 text-xs font-semibold tabular-nums text-gold">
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
                        className="rounded-md border border-gold/25 bg-gold/10 px-2 py-1 font-mono text-[10px] text-gold"
                      >
                        {square}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-white/40">
                      No squares or pieces match this metric in the
                      selected position.
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] text-white/50">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-gold/70" />
                Selected evidence
              </span>

              <span>
                {highlightedSquares.length} highlighted squares
              </span>
            </div>
          </div>

          {/* Evidence panel */}
          <div className="min-w-0 space-y-4">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Position breakdown
                </h4>

                <span className="text-[10px] text-white/40">
                  {selectedSnapshot
                    ? getMoveLabel(selectedSnapshot.ply)
                    : ""}
                </span>
              </div>

              <p className="mb-3 text-xs leading-relaxed text-white/45">
                These counts describe the selected board position.
                Choose a tile to highlight the corresponding squares
                or pieces.
              </p>

              {selectedSnapshot && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EVIDENCE_DEFINITIONS.map((definition) => (
                    <EvidenceTile
                      key={definition.key}
                      definition={definition}
                      evidence={selectedSnapshot.evidence}
                      selected={selectedEvidence === definition.key}
                      onSelect={() =>
                        setSelectedEvidence((current) =>
                          current === definition.key
                            ? null
                            : definition.key,
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            
          </div>
        </div>

        {/* Timeline */}
        <div className="border-t border-white/10 pt-4">
          <Timeline
            snapshots={snapshots}
            selectedIndex={selectedIndex}
            onSelect={setSelectedIndex}
          />

          <p className="mt-2 text-[10px] leading-relaxed text-white/35">
            The game average is calculated across all sampled positions.
            The position breakdown above describes only the selected
            position.
          </p>
        </div>
      </div>
    )}
  </section>
);
}