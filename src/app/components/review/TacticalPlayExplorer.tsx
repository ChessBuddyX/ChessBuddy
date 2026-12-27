
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import { MOTIF_LABELS, type TacticalMotif } from "@/types/game-review";

import ChessBoard from "@/app/components/chess/ChessBoard";
import ExplorerSection from "./ExplorerSection";

import { ExternalLink } from "lucide-react";

import type {
  TacticalPlayAnalysis,
  TacticalPlayEvent,
} from "@/types/game-review";

type PlayerColor = "white" | "black";
const lineLabels = { best: "Best move", played: "Played move", reply: "Opponent reply" };

function EvidenceBoard({ event, color, squares, motif }: {
  event: TacticalPlayEvent; color: PlayerColor; squares: string[]; motif: TacticalMotif | "";
}) {
  const patterns = event.motifs ?? [];
  const [choice, setChoice] = useState(() => patterns.findIndex((item) => item.kind === motif));
  const item = patterns[choice];
  const position = useMemo(() => {
    if (!item) return event.fen;
    const line = item.line === "best" ? event.bestLineUci : event.playedLineUci;
    try {
      const board = new Chess(event.fen);
      board.move(line[0]);
      if (item.line === "reply") board.move(line[1]);
      return board.fen();
    } catch {
      return event.fen;
    }
  }, [event, item]);
  return (
    <>
      {patterns.length > 0 && <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={!item} onClick={() => setChoice(-1)}
            className="rounded-lg border border-border px-2.5 py-1.5 text-xs aria-pressed:border-gold aria-pressed:text-gold">Before move</button>
          {patterns.map((pattern, i) => (
            <button type="button" key={pattern.line + pattern.kind} onClick={() => setChoice(i)}
              aria-pressed={choice === i} className="rounded-lg border border-purple/30 bg-purple/10 px-2.5 py-1.5 text-xs text-purple aria-pressed:border-purple aria-pressed:bg-purple/25">
              {lineLabels[pattern.line]} · {MOTIF_LABELS[pattern.kind]}
            </button>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-muted" aria-live="polite">
          {item ? item.explanation : "Choose a motif to see the position after the move and its key squares."}
        </p>
      </div>}
      <ChessBoard captureHistory={false} position={position}
        boardOrientation={color} isDraggable={false}
        highlightedSquares={item?.squares ?? squares} highlightColor={item ? "#b99bff" : "#facc15"}
        className="mx-auto w-full max-w-130" />
    </>
  );
}

interface TacticalPlayExplorerProps {
  moves: { nodeId: string; ply: number }[];
  analysis: TacticalPlayAnalysis;
  color: PlayerColor;
  gameId: string;
}

function getMoveLabel(event: TacticalPlayEvent): string {
  return "Move " + event.fen.split(" ")[5] + " / " + (event.color === "w" ? "White" : "Black");
}

function getUciSquares(uci: string): string[] {
  const match = uci.match(/^([a-h][1-8])([a-h][1-8])/i);

  if (!match) return [];

  return [match[1], match[2]];
}

function getEventColor(type: TacticalPlayEvent["type"]): string {
  switch (type) {
    case "offensive":
      return "text-purple bg-purple/10 border-purple/25";

    case "defensive":
      return "text-sky-300 bg-sky-400/10 border-sky-400/25";

    case "punishment":
      return "text-rose-300 bg-rose-400/10 border-rose-400/25";

    case "accuracy":
      return "text-gold bg-gold/10 border-gold/25";
  }
}

function EvaluationValue({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-border bg-black/15 p-3">
      <p className="text-xs uppercase tracking-wider text-muted">
        {label}
      </p>

      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
        {(value * 100).toFixed(1)}%
      </p>
    </div>
  );
}

function MoveLine({
  title,
  moves,
  selected,
}: {
  title: string;
  moves: string[];
  selected: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        selected
          ? "border-gold/30 bg-gold/5"
          : "border-border bg-foreground/2"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
        {title}
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {moves.length > 0 ? (
          moves.map((move, index) => (
            <span
              key={`${move}-${index}`}
              className="rounded-md border border-border bg-black/20 px-2 py-1 font-mono text-xs text-foreground/75"
            >
              {move}
            </span>
          ))
        ) : (
          <span className="text-xs text-muted">
            No continuation available.
          </span>
        )}
      </div>
    </div>
  );
}

export default function TacticalPlayExplorer({
  moves,
  analysis,
  color,
  gameId,
}: TacticalPlayExplorerProps) {
  const events = useMemo(
    () =>
      [...analysis.events].sort(
        (a, b) => a.ply - b.ply,
      ),
    [analysis.events],
  );

  const [selectedIndex, setSelectedIndex] = useState(() => {
    const missedIndex = events.findIndex(
      (event) => event.missedOpportunity,
    );

    return missedIndex >= 0 ? missedIndex : 0;
  });

  const [missesOnly, setMissesOnly] = useState(false);
  const [motif, setMotif] = useState<TacticalMotif | "">("");

  const visible = new Set(events.filter((event) =>
    (!missesOnly || event.missedOpportunity) && (!motif || event.motifs?.some((item) => item.kind === motif))));
  const selectedEvent = visible.has(events[selectedIndex]) ? events[selectedIndex] : visible.values().next().value;
  const motifs = [...new Set(events.flatMap((event) => event.motifs?.map((item) => item.kind) ?? []))];

  const highlightedSquares = selectedEvent ? [...new Set([
    ...getUciSquares(selectedEvent.bestMoveUci),
    ...getUciSquares(selectedEvent.playedMoveUci),
  ])] : [];

  const metrics = [
    {
      label: "Offensive",
      value: analysis.offensive,
    },
    {
      label: "Defensive",
      value: analysis.defensive,
    },
    {
      label: "Accuracy",
      value: analysis.accuracy,
    },
    {
      label: "Punishment",
      value: analysis.punishment,
    },
  ];

  const score =
    typeof analysis.score === "number"
      ? Math.round(analysis.score)
      : null;

  return (
    <ExplorerSection
      title="Tactical Play Explorer"
      description="Compare the engine's tactical continuation with the move actually played."
      score={score}
      scoreLabel="Average tactical move accuracy"
    >
      {events.length === 0 ? (
        <div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {!analysis.sampledPositions
              ? "Tactical data is unavailable for this side in the saved review."
              : analysis.opportunities
                ? "Event details are unavailable in this saved review."
                : "No tactical decisions or missed opportunities were detected for this player."}
          </p>
          {analysis.sampledPositions > 0 && (
            <p className="mt-3 text-xs text-muted">
              {analysis.sampledPositions} positions examined.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Tactical category scores */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="rounded-xl border border-border bg-foreground/2.5 p-3"
              >
                <p className="text-xs text-muted">
                  {metric.label}
                </p>

                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                  {metric.value === null
                    ? "—"
                    : `${Math.round(metric.value)}%`}
                </p>
              </div>
            ))}
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              ["Opportunities", analysis.opportunities],
              ["Opportunities held", analysis.successful],
              ["Missed", analysis.missed],
              ["Defensive resources", analysis.defensiveResources],
              ["Exact best moves", analysis.events.filter(e => e.playedBestMove).length],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-border bg-black/10 p-3"
              >
                <p className="text-xs text-muted">
                  {label}
                </p>

                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                  {value}
                </p>
              </div>
            ))}
          </div>

          {motifs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label htmlFor={"motifs-" + color}>Filter by motif</label>
              <select id={"motifs-" + color} value={motif}
                onChange={(e) => { setMotif(e.target.value as TacticalMotif | ""); setSelectedIndex(-1); }}
                className="rounded-lg border border-border bg-surface-elevated p-2">
                <option value="">All motifs and other moves</option>
                {motifs.map((kind) => <option value={kind} key={kind}>{MOTIF_LABELS[kind]}</option>)}
              </select>
              <span className="text-muted">{visible.size} of {events.length} decisions</span>
            </div>
          )}
          {!selectedEvent && <p className="text-sm text-muted">No moves match these filters.</p>}
          {/* Selected position and evidence */}
          {selectedEvent && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="min-w-0 space-y-3 rounded-xl border border-border bg-black/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Tactical position
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      {getMoveLabel(selectedEvent)}
                    </p>
                  </div>

                  <span
                    className={`rounded-md border px-2 py-1 text-xs font-semibold capitalize ${getEventColor(
                      selectedEvent.type,
                    )}`}
                  >
                    {selectedEvent.type}
                  </span>
                </div>

                <EvidenceBoard key={selectedEvent.nodeId + "-" + motif} event={selectedEvent}
                  color={color} squares={highlightedSquares} motif={motif} />

                <div className="rounded-xl border border-border bg-foreground/2.5 p-3">
                  <p className="text-xs leading-relaxed text-foreground/65">
                    {selectedEvent.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                      {highlightedSquares.map((square) => (
                      <span
                        key={square}
                        className="rounded-md border border-gold/25 bg-gold/10 px-2 py-1 font-mono text-xs text-gold"
                      >
                        {square}
                      </span>
                    ))}
                  </div>
                </div>

                <Link
                  href={`/games/${gameId}?nodeId=${encodeURIComponent(
                    moves.find(move => move.ply === selectedEvent.ply - 1)?.nodeId ?? "root",
                  )}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-purple px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Try the move in game
                  <ExternalLink size={13} />
                </Link>
              </div>

              {/* Engine evidence */}
              <div className="min-w-0 space-y-3">
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Engine evidence
                  </h4>

                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Both evaluations are measured from the side
                    that had to make the selected move.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <EvaluationValue
                    label="Best continuation"
                    value={selectedEvent.bestExpectedPoints}
                  />

                  <EvaluationValue
                    label="Played continuation"
                    value={selectedEvent.playedExpectedPoints}
                  />
                </div>

                <div className="rounded-xl border border-border bg-black/10 p-3">
                  <p className="text-xs uppercase tracking-wider text-muted">
                    Expected points lost
                  </p>

                  <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                    {(selectedEvent.evaluationLoss * 100).toFixed(2)} pts
                  </p>
                </div>

                <MoveLine
                  title="Engine's best continuation"
                  moves={selectedEvent.bestLineUci}
                  selected={true}
                />

                <MoveLine
                  title="Continuation after played move"
                  moves={selectedEvent.playedLineUci}
                  selected={false}
                />

                <div className="rounded-xl border border-border bg-foreground/2.5 p-3">
                  <p className="text-xs uppercase tracking-wider text-muted">
                    Move comparison
                  </p>

                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-muted">Best move</p>
                      <p className="mt-1 font-mono font-semibold text-gold">
                        {selectedEvent.bestMoveUci}
                      </p>
                    </div>

                    <div>
                      <p className="text-muted">Played move</p>
                      <p className="mt-1 font-mono font-semibold text-foreground">
                        {selectedEvent.playedMoveUci}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Event timeline */}
          <div className="border-t border-border pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-foreground">
                  {missesOnly ? "Missed opportunities" : "Decision timeline"}
                </h4>

                <p className="mt-1 text-xs text-muted">
                  Select an event to load its exact board position.
                </p>
              </div>

              <span className="text-xs text-muted">
                <button type="button" aria-pressed={missesOnly}
                  className="rounded-lg border border-gold/40 px-3 py-2 text-gold disabled:opacity-50"
                  disabled={!analysis.missed}
                  onClick={() => {
                    if (!missesOnly) setSelectedIndex(events.findIndex(e => e.missedOpportunity));
                    setMissesOnly(!missesOnly);
                  }}>
                  {missesOnly ? "Show all decisions" : "Missed opportunities (" + analysis.missed + ")"}
                </button>
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-3">
              {events.map((event, index) => {
                if (!visible.has(event)) return null;
                const selected = event === selectedEvent;

                return (
                  <button
                    key={`${event.nodeId}-${event.type}`}
                    type="button"
                    onClick={() => setSelectedIndex(index)}
                    aria-pressed={selected}
                    className={`min-w-32 rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-gold/60 bg-gold/10"
                        : "border-border bg-foreground/2 hover:border-purple/50"
                    }`}
                  >
                    <span className="block text-xs text-muted">
                      {getMoveLabel(event)}
                    </span>

                    <span className="mt-1 block text-xs font-semibold capitalize text-foreground">
                      {event.type}
                    </span>
                    {event.motifs?.length ? <span className="mt-1 block text-[11px] text-purple">
                      {[...new Set(event.motifs.map((item) => MOTIF_LABELS[item.kind]))].join(" · ")}
                    </span> : null}

                    <span
                      className={`mt-2 block text-sm font-semibold tabular-nums ${
                        !event.missedOpportunity
                          ? "text-emerald-300"
                          : "text-rose-300"
                      }`}
                    >
                      {event.score.toFixed(1)}%
                    </span>

                    <span className="mt-1 block text-xs text-muted">
                      {event.playedBestMove
                        ? "Best move played"
                        : event.missedOpportunity ? "Missed opportunity" : "Close alternative"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-muted">
            Examined {analysis.sampledPositions} positions. Tactical
            decisions include checks, forcing lines and costly quiet moves. A miss
            means at least 5 percentage points of estimated score lost, a missed
            forced mate or allowing mate. Only moves with alternatives count.
          </p>
        </div>
      )}
    </ExplorerSection>
  );
}
