import { useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronRight, Crosshair, Fingerprint, Lightbulb, ScanSearch, X } from "lucide-react";
import { MOTIF_LABELS } from "@/types/game-review";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";
import c from "./compact.module.css";

export type CompactStyle = "Orbit" | "Ledger" | "Bento" | "Pocket";
type Chance = Insights["tactics"][number]["events"][number];
type Metric = {
  label: string;
  score: number;
  value: string;
  note: string;
  advice: string;
  events?: Chance[];
  details?: Insights["skills"][number]["details"];
  color: string;
};
const groups = [
  { name: "Tactics", title: "Tactical opportunities", icon: Crosshair },
  { name: "Patterns", title: "Recurring mistakes", icon: Fingerprint },
  { name: "Skills", title: "Positional skills", icon: ScanSearch },
] as const;

function getMetrics(report: Insights): Record<typeof groups[number]["name"], Metric[]> {
  const events = report.tactics.flatMap(t => t.events);
  return {
    Tactics: report.tactics.map(t => ({
      label: t.label, score: 100 * (t.total - t.missed) / t.total,
      value: Math.round(100 * (t.total - t.missed) / t.total) + "%",
      note: (t.total - t.missed) + " handled · " + t.missed + " missed",
      advice: t.advice, events: t.events, color: "var(--green)",
    })),
    Patterns: report.patterns.map(p => {
      const delta = p.previousRate === null ? null : Math.round((p.rate - p.previousRate) * 10) / 10;
      const change = delta === null ? "No comparison" : (delta > 0 ? "+" : "") + delta + " pts";
      return {
        label: MOTIF_LABELS[p.kind], score: p.rate, value: p.missed + "/" + p.total,
        note: p.games + (p.games === 1 ? " game" : " games") + " · " + change,
        advice: p.missed + " of " + p.total + " chances missed. " + change + " compared with the previous " + report.days + " days.",
        events: events.filter(e => e.motifs.includes(p.kind)), color: "var(--miss)",
      };
    }),
    Skills: report.skills.map(skill => ({
      ...skill, value: String(skill.score), note: skill.games + " games",
      color: skill.score >= 80 ? "var(--green)" : skill.score >= 60 ? "var(--purple)" : "var(--quality-mistake)",
    })),
  };
}

function Gauge({ score, value, color }: Pick<Metric, "score" | "value" | "color">) {
  return <span className={c.gauge} style={{ "--score": score + "%", "--tone": color } as CSSProperties}>
    <b>{value}</b>
  </span>;
}

export default function Compact({ variant, report, recent }: {
  variant: CompactStyle; report: Insights; recent: DashboardData["recent"];
}) {
  const metrics = getMetrics(report);
  const [pane, setPane] = useState("Tactics");
  const [selected, select] = useState<Metric>();
  const [filter, setFilter] = useState("All");
  const dialog = useRef<HTMLDialogElement>(null);
  const phases = [...report.phases].sort((a,b) => (a.accuracy ?? 0) - (b.accuracy ?? 0));
  const worst = phases[0], best = phases[phases.length - 1];
  const focus = metrics.Tactics[0];
  const filters = ["All", "Missed", "Handled"];
  const matches = selected?.events?.filter(e => filter === "All" || e.missed === (filter === "Missed")) ?? [];
  function open(metric: Metric, initial = "All") {
    select(metric);
    setFilter(initial);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  return <div className={c.compact} data-variant={variant}>
    <article className={c.focus}>
      <div>
        <span className={c.eyebrow}><Lightbulb size={15}/> Next focus</span>
        <h3>{focus.label} <small>{report.tactics[0].missed} missed</small></h3>
        <p>{focus.advice}</p>
      </div>
      <div className={c.phase}>
        <b>{worst.name} · {worst.accuracy}% accuracy</b>
        <p>{worst.advice}</p>
      </div>
      <div className={c.best}>
        <Gauge score={best.accuracy!} value={best.accuracy + "%"} color="var(--green)"/>
        <div><b>Strongest phase</b><p>{best.name} · {best.moves} moves</p></div>
      </div>
      <button className={c.review} onClick={() => open(focus, "Missed")}>Review misses <ArrowRight size={14}/></button>
    </article>
    {variant === "Pocket" && <div role="group" aria-label="Weakness group" className={c.tabs}>
      {groups.map(({name,icon:Icon}) => <button key={name} aria-pressed={name === pane} onClick={() => setPane(name)}>
        <Icon size={15}/>{name}
      </button>)}
    </div>}
    <div className={c.panels}>
      {groups.map(({name,title,icon:Icon}) => variant !== "Pocket" || pane === name ?
        <article key={name} className={c.panel} data-group={name}>
          <header>
            <h3><Icon size={17}/>{title}</h3>
            <small>{name === "Patterns" ? "Missed / total" : name === "Skills" ? "Score / 100" :
              (report.opportunities-report.missed) + " handled · " + report.missed + " missed"}</small>
          </header>
          <div className={c.items}>
            {metrics[name].map(metric => <button key={metric.label} className={c.item} onClick={() => open(metric)}>
              <Gauge {...metric}/>
              <span className={c.label}>{metric.label}</span>
              <small>{metric.note}</small>
              <ChevronRight size={14} aria-hidden/>
            </button>)}
          </div>
        </article> : null)}
    </div>
    <dialog ref={dialog} className={c.detail} aria-labelledby="metric-title">
      <header>
        <h3 id="metric-title">{selected?.label} · {selected?.value}</h3>
        <button aria-label="Close details" onClick={() => dialog.current?.close()}><X size={17}/></button>
      </header>
      <p>{selected?.advice}</p>
      {selected?.details?.map(detail => <div className={c.stat} key={detail.name}>{detail.name}<b>{detail.score}</b></div>)}
      {selected?.events && <>
        <div role="group" aria-label="Filter opportunities" className={c.tabs}>
          {filters.map(f => <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
        {!matches.length && <p role="status">No {filter.toLowerCase()} moves in this group.</p>}
        {matches.map(e =>
          <div key={e.nodeId} className={c.result}>
            <div><b>Move {e.move}</b> <span style={{color:e.missed ? "var(--miss)" : "var(--green)"}}>{e.missed ? "Missed" : "Handled"}</span>
              <p>{recent.find(g => g.id === e.gameId)?.title} · {e.motifs.map(k => MOTIF_LABELS[k]).join(", ")}</p></div>
            <div>Played {e.played}<p>Best {e.best}</p></div>
          </div>)}
      </>}
    </dialog>
  </div>;
}
