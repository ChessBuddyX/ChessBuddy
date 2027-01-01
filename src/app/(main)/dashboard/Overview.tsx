import OriginMenu from "@/app/components/OriginMenu";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { activityStats, volume } from "./profileData";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, ChevronRight, ListChecks } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";

import { dateLabel, panel } from "./Charts";

const heading = "flex items-center gap-2 text-sm font-semibold";
type Day = DashboardData["activity"][number];

export function Activity({ days }: { days: Day[] }) {
  const [selected, select] = useState<number>();
  const offset = (new Date(days[0].date).getUTCDay() + 6) % 7;
  const [hover, setHover] = useState<number>();
  const active = selected ?? days.length - 1;
  const weekStart = Math.floor((active + offset) / 7) * 7 - offset;
  const day = days[hover ?? active];
  const { active: activeDays, streak, best } = activityStats(days);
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
          <OriginMenu className="mb-4 min-w-0" label="Activity day" value={active}
            options={days.map((_, i) => i)} maxHeight={186} onSelect={select}
            format={i => `${dateLabel(days[i].date)} · ${volume(days[i])} activities`} />
          <div className="grid grid-cols-3 gap-3">
            {[[activeDays, "Active days"], [streak, "Ending streak"], [best, "Best in period"]].map(([value,label]) =>
              <div key={label}><div className="text-lg font-semibold">{value}</div><p className="text-xs text-muted">{label}</p></div>)}
          </div>
          <div aria-live="polite" className="mt-4 rounded-xl bg-background/60 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <b>{dateLabel(day.date)}</b>
              {day.daily && <span className="text-xs text-green">Daily solved</span>}
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {[
                ["Reviews", day.games + (day.studyReviews ?? 0)],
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

const TrainingExercise = dynamic(() => import("./TrainingExercise"), { ssr: false });

type Exercise = DashboardData["training"][number];
type Task = { name: string; href: string; done: boolean; drill?: Exercise };

export function Plan({ data, refresh, onSolved, renderTasks }: {
  renderTasks?: (tasks: Task[], open: (drill: Exercise) => void) => ReactNode;
  data: DashboardData;
  refresh: () => void;
  onSolved: (exercise: DashboardData["training"][number]) => void;
}) {
  const today = data.activity.at(-1)!;
  const [exercise, select] = useState<DashboardData["training"][number]>();
  const practice = "/puzzles?tab=practice";
  const houses = today.practice + today.personal;
  const tasks = [
    { name: "Solve the daily puzzle", href: "/puzzles?tab=daily", done: today.daily },
    ...(data.due || today.recalls ? [{
      name: data.due ? "Revisit " + data.due + " due " + (data.due === 1 ? "puzzle" : "puzzles") : "Revisited due puzzles",
      href: practice, done: !data.due,
    }] : []),
    { name: "Complete 3 houses · " + Math.min(houses, 3) + "/3", href: practice, done: houses >= 3 },
    ...data.training.map(drill => ({ ...drill, drill })),
  ];
  const dialog = exercise && <TrainingExercise drill={exercise} refresh={refresh} onSolved={onSolved} close={() => select(undefined)} />;
  if (renderTasks) return <>{renderTasks(tasks, select)}{dialog}</>;
  const next = tasks.find(task => !task.done);
  const action = "flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 font-semibold text-primary-foreground hover:brightness-110";
  const label = <>{next ? tasks.every(task => !task.done) ? "Start training" : "Continue training" : "Extra practice"} <ArrowRight size={14} /></>;
  return (
    <section className={panel + " flex flex-col"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={heading}><ListChecks size={16} className="text-purple" />Today’s training</h2>
        <span className="text-xs text-muted">{tasks.filter(t => t.done).length} of {tasks.length}</span>
      </div>
      <progress className="mt-4 h-2 w-full accent-purple" aria-label="Training progress" value={tasks.filter(t => t.done).length} max={tasks.length}/>
      <ul className="my-4 divide-y divide-border text-xs">
        {tasks.map(task => {
          const contents = <>
            <span className="min-w-0 text-left">
              <span className={task.done ? "line-through text-muted" : ""}>{task.name}</span>
              {"drill" in task && <span className="mt-1 block text-xs text-muted">{task.reason}</span>}
            </span>
            <ChevronRight size={13} className="shrink-0 text-muted" />
          </>;
          const row = "flex min-h-12 flex-1 items-center justify-between gap-3 py-3 leading-relaxed hover:text-gold";
          return <li key={"drill" in task ? task.slot : task.name} className="flex items-center gap-3">
            <span className={"grid size-4 shrink-0 place-items-center rounded-full border " +
              (task.done ? "border-green/30 bg-green/15 text-green" : "border-muted/50")}>
              {task.done && <Check size={11} />}<span className="sr-only">{task.done ? "Completed" : "Pending"}</span>
            </span>
            {"drill" in task
              ? <button type="button" className={row} onClick={() => select(task.drill)}>{contents}</button>
              : <Link href={task.href} className={row}>{contents}</Link>}
          </li>;
        })}
      </ul>
      <p className="mb-5 text-xs leading-relaxed text-muted">Play the best move in each exercise. Progress saves automatically.</p>
      {next && "drill" in next
        ? <button type="button" className={action} onClick={() => select(next.drill)}>{label}</button>
        : <Link href={next?.href ?? practice} className={action}>{label}</Link>}
      {dialog}
    </section>
  );
}
