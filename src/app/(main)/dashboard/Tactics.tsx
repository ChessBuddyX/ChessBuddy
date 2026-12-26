import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Crosshair } from "lucide-react";
import type { Insights } from "@/backend/lib/training/insights";
import { MOTIF_LABELS, type TacticalMotif } from "@/types/game-review";
import { dateLabel, panel, percentage } from "./Charts";

type Category = Insights["tactics"][number];
type Games = Map<string, { title?: string; day: string }>;

function Opportunities({ category, games }: { category: Omit<Category, "type" | "label">; games: Games }) {
  const [filter, setFilter] = useState<"All" | "Missed" | "Handled">("All");
  const [limit, setLimit] = useState(4);
  const { events, advice, total, missed } = category;
  const options = { All: total, Missed: missed, Handled: total - missed };
  const rows = events.filter((event) => filter === "All" || event.missed === (filter === "Missed"));
  return (
    <div className="pb-5">
      <p className="text-xs leading-relaxed text-muted">{advice}</p>
      <div role="group" aria-label="Filter opportunities" className="my-4 flex flex-wrap gap-2 text-xs">
        {(["All", "Missed", "Handled"] as const).map((key) =>
          <button key={key} data-filter={key} type="button" aria-pressed={filter === key}
            onClick={() => { setFilter(key); setLimit(4); }}
            className="cursor-pointer rounded-lg px-2.5 py-2 text-muted hover:bg-purple/10 aria-pressed:bg-purple/15 aria-pressed:text-purple">
            {key} {options[key]}
          </button>)}
      </div>
      <div key={filter} className=" rounded-xl border border-border bg-background/60">
        {!rows.length && <p className="p-3 text-xs text-muted">No {filter.toLowerCase()} chances in this category.</p>}
        {rows.slice(0,limit).map((event, i) => {
          const game = games.get(event.gameId);
          const side = event.color === "w" ? "White" : "Black";
          return <Link key={event.gameId + "-" + event.nodeId + "-" + i} prefetch={false}
            href={`/games/${event.gameId}?nodeId=${encodeURIComponent(event.nodeId)}`}
            className="group/row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-5 text-xs last:border-none hover:bg-purple/10 focus-visible:outline-inset">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="shrink-0 font-semibold">{event.move ? "Move " + event.move : side}</span>
                <span className={event.missed ? "text-rose-300" : "text-green"}>{event.missed ? "Missed" : "Handled"}</span>
                {event.missed && event.loss > 0 &&
                  <span  className="text-xs text-muted">Expected score −{event.loss} pts</span>}
              </div>
              <p className="mt-2 text-xs leading-relaxed [overflow-wrap:anywhere] text-muted">{game && dateLabel(game.day) + " · "}{side} · {game?.title || "Reviewed game"}</p>
              {event.motifs?.length > 0 && <p className="mt-1.5 text-xs text-purple">
                {event.motifs.map((kind) => MOTIF_LABELS[kind]).join(" · ")}
              </p>}
              {event.allowed?.length > 0 && <p className="mt-1.5 text-xs text-rose-300">
                Opponent reply · {event.allowed.map((kind) => MOTIF_LABELS[kind]).join(" · ")}
              </p>}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted max-sm:col-span-2 sm:flex-col sm:text-right">
              <div>Played <span className="font-mono text-foreground">{event.played || "—"}</span></div>
              <div>Best <span className="font-mono text-green">{event.best || "—"}</span></div>
            </div>
            <ArrowUpRight size={14} className="shrink-0 text-muted group-hover/row:text-purple max-sm:col-start-2 max-sm:row-start-1" />
          </Link>;
        })}
        {limit < rows.length && <button className="w-full text-purple" onClick={() => setLimit(limit+5)}>Show more · {rows.length-limit} remaining</button>}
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
  const rows = report.patterns.map(row => ({
    ...row, events: events.filter(event => event.motifs.includes(row.kind)), advice: motifTips[row.kind],
  }));
  const active = rows.find(({ kind }) => kind === selected);
  if (!rows.length) return null;
  return (
    <div className="mt-5 border-y border-border py-6">
      <h3 className="text-xs font-semibold">Recurring mistake patterns</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">Ranked by games with misses. Change compares miss rates with the previous {report.days} days. Select a pattern for its positions.</p>
      <div className="mt-4 space-y-2.5">
        <div className="grid grid-cols-[1fr_3rem_3rem_4rem] gap-2 px-3 max-sm:hidden text-right text-xs text-muted">
          <span className="text-left">Pattern</span><span>Missed</span><span>Games</span><span>Change</span>
        </div>
        {rows.map(({ kind, total, missed, games: gameCount, rate, previousRate }) => {
          const delta = previousRate === null ? null : Math.round((rate - previousRate) * 10) / 10;
          return (
          <div key={kind}>
          <button aria-expanded={kind === selected} type="button" aria-pressed={kind === selected}
            onClick={() => setSelected(kind === selected ? undefined : kind)}
            className="grid w-full cursor-pointer grid-cols-3 items-center gap-2 rounded-xl border border-border bg-background/50 p-3 text-left text-xs sm:grid-cols-[1fr_3rem_3rem_4rem] sm:text-right hover:border-purple/50 aria-pressed:border-purple aria-pressed:bg-purple/15">
            <span className="text-left font-semibold [overflow-wrap:anywhere] max-sm:col-span-3">{MOTIF_LABELS[kind]} {kind === selected ? "−" : "+"}</span>
            <span className={missed ? "text-rose-300" : "text-green"}><span className="mb-1 block text-xs text-muted sm:hidden">Missed</span>{missed}/{total}</span><span><span className="mb-1 block text-xs text-muted sm:hidden">Games</span>{gameCount}</span>
            <span className={"text-xs " + (!delta ? "text-muted" : delta > 0 ? "text-rose-300" : "text-green")}>
              <span className="mb-1 block text-muted sm:hidden">Change</span>
              {delta === null ? "—" : (delta > 0 ? "+" : "") + delta + " pts"}
            </span>
          </button>
          {kind === selected && active && <div className="mt-4"><Opportunities category={active} games={games}/></div>}
          </div>
        );})}
      </div>

    </div>
  );
}

export function Tactics({ report, games }: { report: Insights; games: Games }) {
  return (
    <section className={panel} id="opportunities">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Crosshair size={16} className="text-purple" />Tactical opportunities</h2>
        <div className="flex gap-3 text-xs">
          <span className="text-green">{report.opportunities - report.missed} handled</span>
          <span className="text-rose-300">{report.missed} missed</span>
        </div>
      </div>
      {!report.opportunities ? <p className="mt-4 text-xs text-muted">No tactical chances recorded in these reviews.</p>
        : <p className="mt-3 mb-1 text-xs leading-relaxed text-muted">Open a category to revisit each move on the board.</p>}
      <Patterns report={report} games={games} />
      {report.tactics.length > 0 && <button className="text-sm text-purple" onClick={event => event.currentTarget.closest("section")?.querySelectorAll("details").forEach(item => item.open = false)}>Collapse categories</button>}
      {report.tactics.map((item) => (
        <details key={item.type} id={"tactics-" + item.type} className="group scroll-mt-20 border-b border-border last:border-none lg:scroll-mt-4">
          <summary className="flex cursor-pointer list-none items-center gap-3 py-5 text-xs [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap justify-between gap-x-2 gap-y-1">
                <span className="font-semibold group-open:text-purple">{item.label}</span>
                <span className="text-muted">{item.total-item.missed} handled · {item.missed} missed</span>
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
    </section>
  );
}
