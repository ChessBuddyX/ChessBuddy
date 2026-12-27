import { useState } from "react";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, ChevronRight, ListChecks, Radar, TrendingUp } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";

import { dateLabel, panel } from "./Charts";

const heading = "flex items-center gap-2 text-sm font-semibold";
type Day = DashboardData["activity"][number];

function volume(day: Day) {
  return day.games + day.practice + day.personal + Number(day.daily) + day.recalls;
}

export function Activity({ days }: { days: Day[] }) {
  const [selected, select] = useState<number>();
  const offset = (new Date(days[0].date).getUTCDay() + 6) % 7;
  const [hover, setHover] = useState<number>();
  const active = selected ?? days.length - 1;
  const weekStart = Math.floor((active + offset) / 7) * 7 - offset;
  const day = days[hover ?? active];
  let best = 0, streak = 0;
  for (const entry of days) {
    streak = volume(entry) ? streak + 1 : 0;
    best = Math.max(best, streak);
  }
  const colors = ["bg-border", "bg-purple/30", "bg-purple/50", "bg-purple/75", "bg-purple"];
  const weeks = Math.ceil((offset + days.length) / 7);
  return (
    <section className={panel + " @container"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={heading}><CalendarDays className="text-purple" size={16} />Activity</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted max-lg:hidden">Activities
          {colors.map((c,i) => <span key={c} className="flex items-center gap-1"><span className={"size-3 rounded-sm "+c}/>{i}{i===4 && "+"}</span>)}
        </div>
      </div>
      <div className="mt-5 grid items-start gap-6 @min-[620px]:grid-cols-[minmax(0,1fr)_minmax(250px,1fr)]">
        <div className="mx-auto w-full max-w-[20rem] max-lg:hidden">
          <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1 text-center text-xs text-muted">
            <span>Week</span>
            {["M","T","W","T","F","S","S"].map((label,i) => <span key={i}>{label}</span>)}
            {Array.from({length:weeks},(_,week) => <span key={week} className="self-center text-left" style={{gridColumn:1,gridRow:week+2}}>
              {dateLabel(days[Math.max(0,week*7-offset)].date)}
            </span>)}
            {days.map((entry,i) => {
              const total = volume(entry);
              return <button key={entry.date} type="button" aria-label={dateLabel(entry.date)+" · "+total+" activities"} aria-pressed={active === i}
                tabIndex={active===i ? 0 : -1}
                style={{gridColumn:(i+offset)%7+2,gridRow:Math.floor((i+offset)/7)+2}}
                className={"calendar-day aspect-square w-full rounded-md aria-pressed:ring-2 aria-pressed:ring-gold "+colors[Math.min(total,4)]}
                onPointerEnter={e => { if (e.pointerType === "mouse") setHover(i); }} onPointerLeave={() => setHover(undefined)} onClick={() => { setHover(undefined); select(i); }}
                onKeyDown={event => {
                  const keys:Record<string,number> = {ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-7,ArrowDown:i+7,Home:0,End:days.length-1};
                  if(!Object.hasOwn(keys,event.key)) return;
                  event.preventDefault();
                  const target = Math.min(days.length-1,Math.max(0,keys[event.key]));
                  setHover(undefined); select(target);
                  event.currentTarget.parentElement?.querySelectorAll("button")[target]?.focus();
                }}/>
            })}
          </div>
        </div>
        <div className="lg:hidden">
          <div className="mb-2 flex items-center justify-between">
            <button disabled={weekStart <= 0} className="text-purple disabled:opacity-40" onClick={() => select(Math.max(0,active-7))}>Previous week</button>
            <button disabled={weekStart+7 >= days.length} className="text-purple disabled:opacity-40" onClick={() => select(Math.min(days.length-1,active+7))}>Next week</button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {days.map((d,i) => i >= weekStart && i < weekStart+7 && <button key={d.date} aria-pressed={active===i}
              className="rounded-lg bg-background py-1 text-xs aria-pressed:ring-2 aria-pressed:ring-gold" onClick={() => select(i)}>
              {dateLabel(d.date)}<b className="block text-sm text-purple">{volume(d)}</b><span className="sr-only"> activities</span>
            </button>)}
          </div>
        </div>
        <div>
          <select className="mb-4 w-full" aria-label="Activity day" value={active} onChange={e => select(Number(e.target.value))}>
            {days.map((entry,i) => <option key={entry.date} value={i}>{dateLabel(entry.date)} · {volume(entry)} activities</option>)}
          </select>
          <div className="grid grid-cols-3 gap-3">
            {[[days.filter(d => volume(d)).length, "Active days"], [streak, "Ending streak"], [best, "Best in period"]].map(([value,label]) =>
              <div key={label}><div className="text-lg font-semibold">{value}</div><p className="text-xs text-muted">{label}</p></div>)}
          </div>
          <div aria-live="polite" className="mt-4 rounded-xl bg-background/60 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <b>{dateLabel(day.date)}</b>
              {day.daily && <span className="text-xs text-green">Daily solved</span>}
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {[
                ["Reviews", day.games],
                ["Houses solved", day.practice + day.personal],
                ["Puzzles revisited", day.recalls],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">Streaks count only these {days.length} days · UTC. A house is a practice stage.</p>
        </div>
      </div>
    </section>
  );
}

export function PracticePreview({ data, open }: { data: DashboardData; open: () => void }) {
  const today = data.activity.at(-1)!;
  return <section className={panel}>
    <h2 className={heading}><ListChecks size={18} className="text-purple"/>Today’s practice</h2>
    <dl className="practice-preview my-5 grid grid-cols-2 gap-4">
      {[["Puzzles due",data.due],["Personal queue",data.pending],["Daily puzzle",today.daily ? "Solved" : "Open"],["Stages solved",today.practice+today.personal]].map(([name,value]) =>
        <div key={name}><dt className="text-xs text-muted">{name}</dt><dd className="mt-1 text-lg font-semibold">{value}</dd></div>)}
    </dl>
    {data.training.length > 0 && <div className="mb-4 border-t border-border pt-4">
      <p className="mb-2 text-sm font-semibold">Suggested exercises</p>
      <ul className="list-inside list-disc space-y-2 text-sm text-muted">
        {data.training.map(item => <li key={item.href + item.name}>{item.name}</li>)}
      </ul>
    </div>}
    <button className="min-h-11 w-full rounded-lg bg-primary px-3 font-semibold text-primary-foreground" onClick={open}>Open training plan →</button>
  </section>;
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
    <section className={panel + " flex flex-col"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={heading}><ListChecks size={16} className="text-purple" />Today’s training</h2>
        <span className="text-xs text-muted">{tasks.filter(t => t.done).length} of {tasks.length}</span>
      </div>
      <progress className="mt-4 h-2 w-full accent-purple" aria-label="Training progress" value={tasks.filter(t => t.done).length} max={tasks.length}/>
      <ul className="my-4 divide-y divide-border text-xs">
        {tasks.map(task => {
          const manual = "id" in task;
          const icon = <span className={"grid size-4 shrink-0 place-items-center rounded-full border " +
            (task.done ? "border-green/30 bg-green/15 text-green" : "border-muted/50")}>{task.done && <Check size={11} />}</span>;
          return <li key={manual ? task.id : task.name} className="flex min-h-12 items-center gap-3">
            {manual ? <button type="button" aria-pressed={task.done} title="Mark exercise complete"
              aria-label={"Mark complete · " + task.name}
              className="-m-3 grid size-11 place-items-center rounded-md text-purple" onClick={() => toggle(task.id)}><span className="grid size-5 place-items-center rounded border border-purple">{task.done && <Check size={15}/>}</span></button> : task.done ? icon : <span className="size-4 text-center text-muted">·</span>}
            <Link href={task.href} className={"flex flex-1 items-center justify-between gap-3 py-3 leading-relaxed hover:text-gold " +
              (task.done ? "text-muted" : "")}>
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className={task.done ? "line-through" : ""}>{task.name}</span>
                {manual && <span className="mt-1 block text-xs text-muted">{task.reason}</span>}
              </span><ChevronRight size={13} className="shrink-0 text-muted" />
            </Link>
          </li>;
        })}
      </ul>
      <p className="mb-5 text-xs leading-relaxed text-muted">Tick the square boxes when finished. These checks are saved on this device. Other tasks update automatically.</p>
      <Link href={next?.href ?? practice} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground hover:brightness-110">
        {next ? tasks.every(task => !task.done) ? "Start training" : "Continue training" : "Extra practice"} <ArrowRight size={14} />
      </Link>
    </section>
  );
}

export function SkillRadar({ report }: { report: Insights }) {
  const { radar } = report.indicators;
  const prior = report.prior.radar;
  const axes = radar.map((item,i) => ({ ...item, previous: prior[i].score }));
  const mobile = useMediaQuery("(width < 64rem)");
  const point = (i: number, radius: number) => {
    const angle = 2 * Math.PI * i / axes.length;
    return [160 + radius * Math.sin(angle), 108 - radius * Math.cos(angle)];
  };
  const ring = (scores: number[]) => scores.map((score,i) => point(i, score * 0.78).join(",")).join(" ");
  const complete = axes.every(a => a.score !== null);
  const compare = axes.every(a => a.previous !== null);
  const changes = axes.flatMap(a => a.previous === null || a.score === null ? [] :
    [{ label: a.label, change: Math.round((a.score-a.previous)*10)/10 }]).sort((a,b) => Math.abs(b.change)-Math.abs(a.change));
  return (
    <section className={panel + " @container"}>
      <h2 className={heading}><Radar size={16} className="text-purple" />Skill radar</h2>
      <div className="mt-5 flex flex-col items-center gap-5 @min-[600px]:flex-row @min-[600px]:gap-8">
        <svg viewBox="0 0 320 216" className="w-full max-w-96 @min-[600px]:w-[55%]" aria-hidden="true">
          {[25,50,75,100].map(r => <polygon key={r} points={ring(axes.map(() => r))} fill="none" stroke="currentColor" opacity=".14" />)}
          {axes.map((a,i) => {
            const [x,y] = point(i,78);
            const [tx,ty] = point(i,104);
            return <g key={a.label}>
              <line x1={160} y1={108} x2={x} y2={y} stroke="currentColor" opacity=".14" />
              <text x={tx} y={Math.max(13, Math.min(211,ty+4))} textAnchor="middle" fontSize="14" fill="var(--muted)">{a.label}</text>
            </g>;
          })}
          {compare && <polygon points={ring(axes.map(a => a.previous!))} fill="none" stroke="var(--muted)" strokeDasharray="4 3" />}
          {complete && <polygon points={ring(axes.map(a => a.score!))} fill="var(--purple)" fillOpacity=".22" stroke="var(--purple)" strokeWidth={2} />}
          {axes.map((a,i) => a.previous !== null && <circle key={a.label+"prior"} cx={point(i,a.previous*.78)[0]} cy={point(i,a.previous*.78)[1]} r="4" stroke="var(--muted)" fill="none"/>)}
          {axes.map((a,i) => a.score !== null && <circle key={a.label+"now"} cx={point(i,a.score! * .78)[0]} cy={point(i,a.score! * .78)[1]} r="3" fill="var(--purple)" />)}
        </svg>
        <div className="w-full min-w-0 flex-1 text-xs"><details className="radar-values" open={!mobile}><summary className="lg:hidden">Compare scores</summary>
          <div className="mb-2 grid grid-cols-[1fr_3rem_3rem] text-right text-xs text-muted"><span /><span className="text-purple">Now</span>Prior</div>
          {radar.map((a,i) => <div key={a.label} className="grid grid-cols-[1fr_3rem_3rem] border-t border-border py-2.5 text-right">
            <span className="text-left">{a.label}</span><b className="text-purple">{a.score ?? "—"}</b>
            <span className="text-muted">{prior[i].score ?? "—"}</span>
          </div>)}
        </details></div>
      </div>
      {!!changes[0]?.change && <p className="mt-4 text-sm">Largest change · {changes[0].label} {changes[0].change > 0 ? "+" : ""}{changes[0].change} pts</p>}
      <p className="mt-4 text-xs leading-relaxed text-muted">● Now · ○ Prior (dashed) · Rings at 25, 50, 75 and 100. Gaps indicate missing scores.</p>
    </section>
  );
}

export function Improvement({ report, onFocus }: { report: Insights; onFocus: () => void }) {
  const { prior, indicators } = report;
  const weakness = report.tactics.find(p => p.missed);
  const metrics = [
    { label: "Accuracy", value: indicators.accuracy, prior: prior.accuracy, unit: "%" },
    { label: "Tactical success", value: indicators.tactics, prior: prior.tactics, unit: "%" },
    { label: "Blunders / 100 moves", value: indicators.blunderRate, prior: prior.blunderRate, unit: "" },
  ];

  const skill = report.skills[0];
  return (
    <section className={panel + " flex flex-col"}>
      <h2 className={heading}><TrendingUp size={16} className="text-green" />Improvement report</h2>
      <p className="mt-3 text-xs leading-relaxed text-muted">{prior.games ? "Compared with the previous " + report.days + " days · " + prior.games + " games" : "No reviews in the preceding period yet."}</p>
      <div className="my-4 divide-y divide-border">
        <div className="grid grid-cols-[1fr_4rem_5rem] gap-1 pb-2 text-right text-xs text-muted"><span className="text-left">Metric</span><span>Now</span><span>Change</span></div>
        {metrics.map(m => {
          const delta = m.value !== null && m.prior !== null ? Math.round((m.value - m.prior)*10)/10 : null;
          return <div key={m.label} className="grid grid-cols-[1fr_4rem_5rem] items-center gap-1 py-3.5 text-right text-sm">
            <span className="text-left">{m.label}</span><b>{m.value === null ? "—" : m.value + m.unit}</b>
            <span className={"min-w-14 text-right " + (!delta ? "text-muted" : (delta > 0) === !!m.unit ? "text-green" : "text-rose-300")}>
              {delta === null ? "N/A" : (delta > 0 ? "+" : "") + delta + (m.unit ? " pts" : "")}
            </span>
          </div>;
        })}
      </div>
      <div className="rounded-xl bg-purple/8 p-4 text-xs leading-relaxed">
        <p className="mb-2 font-semibold text-purple">Recommended focus</p>
        {weakness ? weakness.label + " · You missed " + weakness.missed + " of " + weakness.total + " chances. Revisit the positions in Weaknesses." :
          skill?.advice ?? "Review a few more games to identify recurring mistakes."}
        <button className="mt-2 block font-semibold text-purple" onClick={onFocus}>Explore weaknesses →</button>
      </div>
    </section>
  );
}
