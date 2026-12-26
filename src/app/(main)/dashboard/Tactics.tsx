import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Crosshair } from "lucide-react";
import type { Insights } from "@/backend/lib/training/insights";
import { MOTIF_LABELS, type TacticalMotif } from "@/types/game-review";
import { dateLabel, panel, percentage } from "./Charts";

type Category = Insights["tactics"][number];
type Games = Map<string, { title?: string; day: string }>;

function notation(move: string) {
  if (!move) return "—";
  return move.slice(0, 2) + "–" + move.slice(2, 4) + (move[4] ? "=" + move[4].toUpperCase() : "");
}

function Opportunities({ category, games }: { category: Omit<Category, "type" | "label">; games: Games }) {
  const [filter, setFilter] = useState<"All" | "Missed" | "Handled">("All");
  const { events, advice, total, missed } = category;
  const options = { All: total, Missed: missed, Handled: total - missed };
  const rows = events.filter((event) => filter === "All" || event.missed === (filter === "Missed"));
  return (
    <div className="pb-3">
      <p className="text-xs leading-relaxed text-muted">{advice}</p>
      <div role="group" aria-label="Filter opportunities" className="my-2 flex flex-wrap gap-1 text-xs">
        {(["All", "Missed", "Handled"] as const).map((key) =>
          <button key={key} data-filter={key} type="button" aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-muted hover:bg-white/5 aria-pressed:bg-purple/15 aria-pressed:text-purple">
            {key} {options[key]}
          </button>)}
      </div>
      <div key={filter} className="max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-border bg-background/60">
        {!rows.length && <p className="p-3 text-xs text-muted">No {filter.toLowerCase()} chances in this category.</p>}
        {rows.map((event, i) => {
          const game = games.get(event.gameId);
          const side = event.color === "w" ? "White" : "Black";
          return <Link key={event.gameId + "-" + event.nodeId + "-" + i} prefetch={false}
            href={`/games/${event.gameId}?nodeId=${encodeURIComponent(event.nodeId)}`}
            className="group/row flex items-center gap-2.5 border-b border-border px-3 py-2.5 text-xs last:border-none hover:bg-purple/10 focus-visible:outline-inset">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-semibold">{event.move ? "Move " + event.move : side}</span>
                <span className={event.missed ? "text-rose-300" : "text-green"}>{event.missed ? "Missed" : "Handled"}</span>
                {event.missed && event.loss > 0 &&
                  <span title="Estimated expected score lost in percentage points" className="text-[11px] text-muted">−{event.loss} pts</span>}
              </div>
              <p className="mt-1 truncate text-[11px] text-muted">{game && dateLabel(game.day) + " · "}{side} · {game?.title || "Reviewed game"}</p>
              {event.motifs?.length > 0 && <p className="mt-1 text-[11px] text-purple">
                {event.motifs.map((kind) => MOTIF_LABELS[kind]).join(" · ")}
              </p>}
              {event.allowed?.length > 0 && <p className="mt-1 text-[11px] text-rose-300">
                Opponent reply · {event.allowed.map((kind) => MOTIF_LABELS[kind]).join(" · ")}
              </p>}
            </div>
            <div className="shrink-0 text-right text-[11px] text-muted">
              <div>Played <span className="font-mono text-foreground">{notation(event.played)}</span></div>
              <div>Best <span className="font-mono text-green">{notation(event.best)}</span></div>
            </div>
            <ArrowUpRight size={14} className="shrink-0 text-muted group-hover/row:text-purple" />
          </Link>;
        })}
      </div>
    </div>
  );
}

const motifTips: Record<TacticalMotif, string> = {
  fork: "Look for a square where one piece can attack two targets at once.",
  pin: "Look past the first piece for a king or a more valuable piece on the same line.",
  skewer: "Attack the more valuable piece in front to expose the piece behind it.",
  discoveredAttack: "Check which lines open when a piece moves out of the way.",
  deflection: "Find a forcing move that draws a defender away from its task.",
  overloadedDefender: "Look for one defender that must protect two different targets.",
  zwischenzug: "Before recapturing, check for a forcing move that preserves the recapture.",
  removingDefender: "Check whether capturing the guard makes another target vulnerable.",
};

function Patterns({ report, games }: { report: Insights; games: Games }) {
  const [selected, setSelected] = useState<TacticalMotif>();
  const events = report.tactics.flatMap((entry) => entry.events);
  const rows = (Object.keys(MOTIF_LABELS) as TacticalMotif[]).flatMap((kind) => {
    const matching = events.filter((event) => event.motifs?.includes(kind));
    return matching.length ? [{
      kind, events: matching, missed: matching.filter((event) => event.missed).length,
      total: matching.length, advice: motifTips[kind],
    }] : [];
  }).sort((a, b) => b.missed - a.missed || b.total - a.total);
  const active = rows.find(({ kind }) => kind === selected);
  if (!rows.length) return null;
  return (
    <div className="mt-3 border-t border-border pt-3">
      <h3 className="text-xs font-semibold">Tactical motifs</h3>
      <p className="mt-1 text-[11px] text-muted">Handled / total · A move can involve several patterns.</p>
      <div className="my-2 flex flex-wrap gap-1.5">
        {rows.map(({ kind, total, missed }) => (
          <button key={kind} type="button" aria-pressed={kind === selected}
            onClick={() => setSelected(kind === selected ? undefined : kind)}
            className="cursor-pointer rounded-lg border border-border bg-background/50 px-2 py-1.5 text-xs hover:border-purple/50 aria-pressed:border-purple aria-pressed:bg-purple/15">
            {MOTIF_LABELS[kind]} <span className="ml-1 text-purple">{total - missed}/{total}</span>
          </button>
        ))}
      </div>
      {active && <Opportunities key={active.kind} category={active} games={games} />}
    </div>
  );
}

export function Tactics({ report, games }: { report: Insights; games: Games }) {
  return (
    <section className={panel} id="opportunities">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Crosshair size={16} className="text-purple" />Tactical opportunities</h2>
        <div className="flex gap-3 text-xs">
          <span className="text-green">{report.opportunities - report.missed} handled</span>
          <span className="text-rose-300">{report.missed} missed</span>
        </div>
      </div>
      {!report.opportunities ? <p className="mt-4 text-xs text-muted">No tactical chances recorded in these reviews.</p>
        : <p className="mt-2 mb-1 text-xs text-muted">Open a category to revisit each move on the board.</p>}
      {report.tactics.map((item) => (
        <details key={item.type} id={"tactics-" + item.type} className="group scroll-mt-20 border-b border-border last:border-none lg:scroll-mt-4">
          <summary className="flex cursor-pointer list-none items-center gap-3 py-3 text-xs [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap justify-between gap-x-2 gap-y-1">
                <span className="font-semibold group-open:text-purple">{item.label}</span>
                <span className="text-muted">{item.missed} of {item.total} missed</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-rose-400/80">
                <div className="h-full bg-green/85" style={{ width: percentage(item.total - item.missed, item.total) }} />
              </div>
            </div>
            <ChevronDown size={15} className="text-muted transition-transform group-open:rotate-180" />
          </summary>
          <Opportunities category={item} games={games} />
        </details>
      ))}
      <Patterns report={report} games={games} />
    </section>
  );
}
