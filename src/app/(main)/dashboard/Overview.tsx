import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, ChevronRight, ListChecks, Radar, TrendingUp } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";
import { MOTIF_LABELS } from "@/types/game-review";
import { dateLabel, panel } from "./Charts";

const heading = "flex items-center gap-2 text-sm font-semibold";
type Day = DashboardData["activity"][number];

function volume(day: Day) {
  return day.games + day.practice + day.personal + Number(day.daily) + day.recalls;
}

export function Activity({ days }: { days: Day[] }) {
  const [selected, select] = useState<number>();
  const offset = (new Date(days[0].date).getUTCDay() + 6) % 7;
  const active = selected ?? days.length - 1;
  const day = days[active];
  let best = 0, streak = 0;
  for (const entry of days) {
    streak = volume(entry) ? streak + 1 : 0;
    best = Math.max(best, streak);
  }
  const colors = ["bg-white/6", "bg-purple/30", "bg-purple/50", "bg-purple/75", "bg-purple"];
  const weeks = Math.ceil((offset + days.length) / 7);
  return (
    <section className={panel + " @container"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={heading}><CalendarDays className="text-purple" size={16} />Activity</h2>
        <div className="flex items-center gap-1 text-[10px] text-muted">Less
          {colors.map(c => <span key={c} className={"size-2.5 rounded-xs " + c} />)} More
        </div>
      </div>
      <div className="mt-6 grid items-start gap-6 @min-[580px]:grid-cols-[minmax(0,1.6fr)_minmax(225px,1fr)] @min-[760px]:gap-10">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-[10px] text-muted">
          <div className="grid grid-rows-7 items-center">
            {["Mon","","Wed","","Fri","","Sun"].map((label,i) => <span key={i}>{label}</span>)}
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1 @min-[400px]:gap-1.5" style={{ gridTemplateColumns: "repeat(" + weeks + ", minmax(0, 1fr))" }}>
            {days.map((entry, i) => {
              const total = volume(entry);
              const label = dateLabel(entry.date) + " · " + total + (total === 1 ? " activity" : " activities");
              return <button key={entry.date} type="button" aria-label={label} aria-pressed={i === active}
                style={{ gridRow: (i + offset) % 7 + 1, gridColumn: Math.floor((i + offset) / 7) + 1 }}
                className={"h-4 min-w-0 cursor-pointer rounded-sm aria-pressed:ring-1 aria-pressed:ring-gold " + colors[Math.min(4,total)]}
                onMouseEnter={() => select(i)} onFocus={() => select(i)} onClick={() => select(i)} />;
            })}
          </div>
        </div>
        <div>
          <div className="flex justify-between gap-3">
            {[[days.filter(d => volume(d)).length, "Active days"], [streak, "Current streak"], [best, "Best streak"]].map(([value,label]) =>
              <div key={label}><div className="text-lg font-semibold">{value}</div><p className="text-[11px] text-muted">{label}</p></div>)}
          </div>
          <div aria-live="polite" className="mt-4 rounded-xl bg-background/60 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <b>{dateLabel(day.date)}</b>
              {day.daily && <span className="text-[11px] text-green">Daily solved</span>}
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {[
                ["Reviews", day.games],
                ["Houses", day.practice + day.personal],
                ["Revisited", day.recalls],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] text-muted">{label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-muted">Recorded activity in these {days.length} days · UTC</p>
        </div>
      </div>
    </section>
  );
}

export function Plan({ data }: { data: DashboardData }) {
  const today = data.activity.at(-1)!;
  const key = ["training", data.username, today.date].join("/");
  const [studied, setStudied] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  function toggle(id: string) {
    const updated = studied.includes(id) ? studied.filter(item => item !== id) : [...studied, id];
    setStudied(updated);
    try { localStorage.setItem(key, JSON.stringify(updated)); } catch { /* Session only. */ }
  }
  const practice = "/puzzles?tab=practice";
  const houses = today.practice + today.personal;
  const tasks = [
    { name: "Solve the daily puzzle", href: "/puzzles?tab=daily", done: today.daily },
    ...(data.due || today.recalls ? [{
      name: data.due ? "Revisit " + data.due + " due " + (data.due === 1 ? "puzzle" : "puzzles") : "Revisited due puzzles",
      href: practice, done: !data.due,
    }] : []),
    { name: "Complete 3 houses · " + Math.min(houses, 3) + "/3", href: practice, done: houses >= 3 },
    ...data.training.map(drill => {
      const id = drill.href + "#" + drill.name;
      return { ...drill, id, done: studied.includes(id) };
    }),
  ];
  const next = tasks.find(task => !task.done);
  return (
    <section className={panel + " flex flex-col bg-linear-to-br from-purple/8 to-transparent"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={heading}><ListChecks size={16} className="text-purple" />Today’s training</h2>
        <span className="text-xs text-muted">{tasks.filter(t => t.done).length} of {tasks.length}</span>
      </div>
      <ul className="my-4 divide-y divide-border text-xs">
        {tasks.map(task => {
          const manual = "id" in task;
          const icon = <span className={"grid size-4 shrink-0 place-items-center rounded-full border " +
            (task.done ? "border-green/30 bg-green/15 text-green" : "border-muted/50")}>{task.done && <Check size={11} />}</span>;
          return <li key={manual ? task.id : task.name} className="flex min-h-12 items-center gap-3">
            {manual ? <button type="button" aria-pressed={task.done} title="Mark exercise complete"
              aria-label={"Mark complete · " + task.name}
              className="-m-2 cursor-pointer p-2" onClick={() => toggle(task.id)}>{icon}</button> : icon}
            <Link href={task.href} className={"flex flex-1 items-center justify-between gap-3 py-3 leading-relaxed hover:text-gold " +
              (task.done ? "text-muted line-through" : "")}>
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {task.name}
                {manual && <span className="mt-1 block text-[11px] text-muted">{task.reason}</span>}
              </span><ChevronRight size={13} className="shrink-0 text-muted" />
            </Link>
          </li>;
        })}
      </ul>
      <p className="mb-5 text-[11px] leading-relaxed text-muted">Tick the two exercises when finished. Progress is saved on this device.</p>
      <Link href={next?.href ?? practice} className="mt-auto flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gold px-3 text-xs font-bold text-black hover:bg-gold-soft">
        {next ? tasks.every(task => !task.done) ? "Start training" : "Continue training" : "Extra practice"} <ArrowRight size={14} />
      </Link>
    </section>
  );
}

export function SkillRadar({ report }: { report: Insights }) {
  const { radar } = report.indicators;
  const prior = report.prior.radar;
  const axes = radar.map((item,i) => ({ ...item, previous: prior[i].score })).filter(item => item.score !== null);
  const point = (i: number, radius: number) => {
    const angle = 2 * Math.PI * i / axes.length;
    return [160 + radius * Math.sin(angle), 108 - radius * Math.cos(angle)];
  };
  const ring = (scores: number[]) => scores.map((score,i) => point(i, score * 0.78).join(",")).join(" ");
  const compare = axes.every(a => a.previous !== null);
  return (
    <section className={panel + " @container"}>
      <h2 className={heading}><Radar size={16} className="text-purple" />Skill radar</h2>
      <div className="mt-5 flex flex-col items-center gap-5 @min-[490px]:flex-row @min-[600px]:gap-8">
        {axes.length >= 3 && <svg viewBox="0 0 320 216" className="w-full max-w-84 @min-[490px]:w-1/2" aria-hidden="true">
          {[25,50,75,100].map(r => <polygon key={r} points={ring(axes.map(() => r))} fill="none" stroke="currentColor" opacity=".14" />)}
          {axes.map((a,i) => {
            const [x,y] = point(i,78);
            const [tx,ty] = point(i,99);
            return <g key={a.label}>
              <line x1={160} y1={108} x2={x} y2={y} stroke="currentColor" opacity=".14" />
              <text x={tx} y={ty+4} textAnchor="middle" fontSize="11" fill="var(--muted)">{a.label}</text>
            </g>;
          })}
          {compare && <polygon points={ring(axes.map(a => a.previous!))} fill="none" stroke="var(--muted)" strokeDasharray="4 3" />}
          <polygon points={ring(axes.map(a => a.score!))} fill="var(--purple)" fillOpacity=".22" stroke="var(--purple)" strokeWidth={2} />
          {axes.map((a,i) => <circle key={a.label} cx={point(i,a.score! * .78)[0]} cy={point(i,a.score! * .78)[1]} r="3" fill="var(--purple)" />)}
        </svg>}
        <div className="w-full min-w-0 flex-1 text-xs">
          <div className="mb-2 grid grid-cols-[1fr_3rem_3rem] text-right text-[11px] text-muted"><span /><span className="text-purple">Now</span>Prior</div>
          {radar.map((a,i) => <div key={a.label} className="grid grid-cols-[1fr_3rem_3rem] border-t border-border py-2.5 text-right">
            <span className="text-left">{a.label}</span><b className="text-purple">{a.score ?? "—"}</b>
            <span className="text-muted">{prior[i].score ?? "—"}</span>
          </div>)}
        </div>
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">Scores out of 100 · {axes.length < 3 ? "The chart needs three measured skills." :
        "Tactical success, phase accuracy, piece activity and king safety. Unmeasured skills are omitted."}</p>
    </section>
  );
}

export function Improvement({ report }: { report: Insights }) {
  const { prior, indicators, conversion, patterns } = report;
  const weakness = patterns.find(p => p.missed);
  const metrics = [
    { label: "Accuracy", value: indicators.accuracy, prior: prior.accuracy, unit: "%" },
    { label: "Tactical success", value: indicators.tactics, prior: prior.tactics, unit: "%" },
    { label: "Blunders / 100 moves", value: indicators.blunderRate, prior: prior.blunderRate, unit: "" },
  ];
  const dropped = conversion.draws + conversion.losses;
  const skill = report.skills[0];
  return (
    <section className={panel + " flex flex-col"}>
      <h2 className={heading}><TrendingUp size={16} className="text-green" />Improvement report</h2>
      <p className="mt-3 text-xs leading-relaxed text-muted">{prior.games ? "Compared with the previous " + report.days + " days · " + prior.games + " games" : "No reviews in the preceding period yet."}</p>
      <div className="my-4 divide-y divide-border">
        {metrics.map(m => {
          const delta = m.value !== null && m.prior !== null ? Math.round((m.value - m.prior)*10)/10 : null;
          return <div key={m.label} className="flex flex-wrap items-center gap-2 py-3.5 text-xs">
            <span className="mr-auto">{m.label}</span><b>{m.value === null ? "—" : m.value + m.unit}</b>
            <span className={"min-w-14 text-right " + (!delta ? "text-muted" : (delta > 0) === !!m.unit ? "text-green" : "text-rose-300")}>
              {delta === null ? "—" : (delta > 0 ? "+" : "") + delta + (m.unit ? " pts" : "")}
            </span>
          </div>;
        })}
      </div>
      <div className="mt-auto rounded-xl bg-purple/8 p-4 text-xs leading-relaxed">
        <p className="mb-2 font-semibold text-purple">Recommended focus</p>
        {weakness ? MOTIF_LABELS[weakness.kind] + " · You missed " + weakness.missed + " of " + weakness.total + " chances. Revisit the positions in Weaknesses." :
          dropped ? "You drew or lost " + dropped + " games after a sustained advantage. Review the turning points." :
          skill?.advice ?? "Review a few more games to identify recurring mistakes."}
      </div>
    </section>
  );
}
