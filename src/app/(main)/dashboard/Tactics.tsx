import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAccess } from "@/app/AccessSession";
import { FREE_WEAKNESS_MOVES, TRIAL_DAYS } from "@/types/access";
import { LockKeyhole, ArrowUpRight, ChevronRight, Crosshair, ScanSearch, X } from "lucide-react";
import type { Insights } from "@/backend/lib/training/insights";
import { MOTIF_LABELS, type TacticalMotif } from "@/types/game-review";
import { dateLabel, percentage } from "./Charts";
import s from "./Tactics.module.css";

type Category = Omit<Insights["tactics"][number], "type">;
export type Games = Map<string, { title?: string; day: string }>;
type ReviewProps = { category: Category; games: Games };
const filters = ["All", "Missed", "Handled"] as const;
type Filter = typeof filters[number];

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

export function Opportunities({ category, games }: ReviewProps) {
  const [filter, setFilter] = useState<Filter>("All");
  const { advice, total, missed } = category;
  const counts = { All: total, Missed: missed, Handled: total - missed };

  return <>
    <p className={s.advice}>{advice}</p>
    <div role="group" aria-label="Filter opportunities" className={s.filters}>
      {filters.map(key =>
        <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
          {key} <strong>{counts[key]}</strong>
        </button>)}
    </div>
    <MoveList key={filter} filter={filter} category={category} games={games} />
  </>;
}

export function MoveList({ category, games, filter }: ReviewProps & { filter: Filter }) {
  const limited = useAccess()?.limited || category.events.length < category.total;
  const events = limited ? category.events.slice(0, FREE_WEAKNESS_MOVES) : category.events;
  const rows = events.filter(event => filter === "All" || event.missed === (filter === "Missed"));
  const total = filter === "All" ? category.total : filter === "Missed" ? category.missed : category.total - category.missed;
  const hidden = total - rows.length;
  return (
    <div className={s.moves} role="region" aria-label={filter + " moves"} tabIndex={0}>
      {!total && <p className={s.empty}>No {filter.toLowerCase()} chances in this category.</p>}
      {rows.map((event, i) => {
        const game = games.get(event.gameId);
        const side = event.color === "w" ? "White" : "Black";
        return <Link key={event.gameId + "-" + event.nodeId + "-" + i} prefetch={false}
          href={`/games/${event.gameId}?nodeId=${encodeURIComponent(event.nodeId)}`}
          className={s.move}>
          <span className={s.description}>
            <span className={s.status}>
              <strong>{event.move ? "Move " + event.move : side}</strong>
              <span className={event.missed ? s.miss : s.good}>{event.missed ? "Missed" : "Handled"}</span>
              {event.missed && event.loss > 0 && <span title="Expected score lost">
                <span className="sr-only">Expected score </span>−{event.loss} pts
              </span>}
            </span>
            <span className={s.game}>{game && dateLabel(game.day) + " · "}{side} · {game?.title || "Reviewed game"}</span>
            {event.motifs?.length > 0 && <span className={s.motifs}>{event.motifs.map(kind => MOTIF_LABELS[kind]).join(" · ")}</span>}
            {event.allowed?.length > 0 && <span className={s.miss}>Opponent reply · {event.allowed.map(kind => MOTIF_LABELS[kind]).join(" · ")}</span>}
          </span>
          <span className={s.notation}>
            <span>Played <b>{event.played || "—"}</b></span>
            <span>Best <b className={s.good}>{event.best || "—"}</b></span>
          </span>
          <ArrowUpRight size={15} aria-hidden />
        </Link>;
      })}
      {hidden > 0 && <div className={s.locked} role="status">
        <LockKeyhole size={17} aria-hidden />
        <span><strong>{hidden} {hidden === 1 ? "move" : "moves"} locked</strong>
          <small>After {TRIAL_DAYS} active days, only the first {FREE_WEAKNESS_MOVES} moves in this list remain available.</small>
        </span>
      </div>}
    </div>
  );
}

// Mount only the selected list. Long reviews should not slow down the summary.
export function ReviewButton({ category, games, className, children }: ReviewProps & {
  className: string; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} aria-haspopup="dialog" onClick={() => {
      setOpen(true);
      dialog.current?.showModal();
    }}>{children}</button>
    <dialog ref={dialog} className={s.dialog} aria-label={category.label}
      onClose={() => setOpen(false)} onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
      <div className={s.sheet}>
        <div className={s.title}>
          <h2>{category.label}</h2>
          <button type="button" aria-label="Close moves" onClick={() => dialog.current?.close()}><X size={19}/></button>
        </div>
        {open && <Opportunities category={category} games={games}/>}
      </div>
    </dialog>
  </>;
}

type Props = { report: Insights; games: Games };

function Patterns({ report, games }: Props) {
  const events = report.tactics.flatMap(entry => entry.events);
  return <section className={s.card}>
    <h2><ScanSearch size={17} aria-hidden/>Recurring patterns</h2>
    <p className={s.explanation}>Ranked by games with misses. Change compares miss rates with the previous {report.days} days.</p>
    <div className={s.columns} aria-hidden="true">
      <span>Pattern</span><span>Missed</span><span>Change</span>
    </div>
    {report.patterns.map(({kind, total, missed, games: gameCount, rate, previousRate}) => {
      const delta = previousRate === null ? null : Math.round((rate - previousRate) * 10) / 10;
      const label = MOTIF_LABELS[kind];
      const category = { label, total, missed, advice: motifTips[kind], events: report.patternPreviews?.[kind] ?? events.filter(e => e.motifs.includes(kind)) };
      return <ReviewButton key={kind} category={category} games={games} className={s.pattern}>
        <span className={s.name}>
          <strong>{label}</strong>
          <small>{gameCount} {gameCount === 1 ? "game" : "games"} with misses</small>
        </span>
        <span className={missed ? s.miss : s.good}><span className="sr-only">Missed </span>{missed}/{total}</span>
        <span className={!delta ? s.neutral : delta > 0 ? s.miss : s.good}>
          <span className="sr-only">Change </span>{delta === null ? "—" : (delta > 0 ? "+" : "") + delta + " pts"}
        </span>
        <ChevronRight size={15} aria-hidden/>
      </ReviewButton>;
    })}
  </section>;
}

export function Tactics({ report, games }: Props) {
  const handled = report.opportunities - report.missed;
  const success = percentage(handled, report.opportunities);
  return <div className={s.layout} id="opportunities">
    <section className={s.card}>
      <h2><Crosshair size={17} aria-hidden/>Tactical opportunities</h2>
      {!report.opportunities ? <p className={s.empty}>No tactical chances recorded in these reviews.</p> : <>
        <div className={s.overview}>
          <div className={s.dial} style={{background: `conic-gradient(var(--positive) ${success}, var(--negative) 0)`}}>
            <span><strong>{success}</strong>Success</span>
          </div>
          <dl>
            <div><dt><i className={s.good}/>Handled</dt><dd>{handled}</dd></div>
            <div><dt><i className={s.miss}/>Missed</dt><dd>{report.missed}</dd></div>
          </dl>
        </div>
        {report.tactics.map(item => (
          <ReviewButton key={item.type} category={item} games={games} className={s.category}>
            <strong>{item.label}</strong>
            <span className={s.counts}>
              <span className={s.good}>{item.total-item.missed} handled</span>
              <span className={s.miss}>{item.missed} missed</span>
            </span>
            <span className={s.bar}><span style={{ width: percentage(item.total-item.missed, item.total) }}/></span>
            <ChevronRight size={16} aria-hidden/>
          </ReviewButton>
        ))}
      </>}
    </section>
    {report.patterns.length > 0 && <Patterns report={report} games={games}/>}
  </div>;
}
