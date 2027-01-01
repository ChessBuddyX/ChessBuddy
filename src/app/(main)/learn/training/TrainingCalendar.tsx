import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { calendarDays, calendarMonth, type CalendarRound } from "@/lib/trainingProgress";
import type { TrainingRound } from "@/lib/learnTraining";
import s from "./TrainingProgress.module.css";

type Props = { rounds: TrainingRound[]; archive?: CalendarRound[]; loadArchive: boolean };
const weekdays = ["M", "T", "W", "T", "F", "S", "S"];

function Month({ date, rounds, archive, loadArchive }: Props & { date: Date }) {
  const { from, to, offset } = calendarMonth(date);
  const [saved, setSaved] = useState<CalendarRound[] | null | undefined>(loadArchive ? undefined : archive ?? []);
  const [retry, setRetry] = useState(0);
  const [selected, select] = useState<number>();
  useEffect(() => {
    if (!loadArchive) return;
    const controller = new AbortController();
    fetch("/api/learn/training/calendar?from=" + from + "&to=" + to, {
      signal: controller.signal, cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!controller.signal.aborted) setSaved(data.archive);
    }).catch(() => { if (!controller.signal.aborted) setSaved(null); });
    return () => controller.abort();
  }, [from, to, loadArchive, retry]);

  if (saved === undefined) return <p role="status">Loading calendar…</p>;
  if (saved === null) return <p role="alert">Couldn’t load older rounds. <button onClick={() => {
    setSaved(undefined); setRetry(retry + 1);
  }}>Try again</button></p>;
  const days = calendarDays(date, rounds, saved);
  const active = days.filter(day => day.rounds > 0).length;
  const total = days.reduce((sum, day) => sum + day.rounds, 0);
  const index = selected ?? days.findLastIndex(day => day.rounds > 0);
  const chosen = days[index];
  const now = new Date();
  const today = now.getTime() >= from && now.getTime() < to ? now.getDate() : 0;

  return <>
    <p>{active} active {active === 1 ? "day" : "days"} · {total} {total === 1 ? "round" : "rounds"}</p>
    <div className={s.days}>
      {weekdays.map((label, i) => <span key={i} aria-hidden>{label}</span>)}
      {days.map(({ rounds, positions, independent }, i) => {
        const label = new Date(date.getFullYear(), date.getMonth(), i + 1).toLocaleDateString(undefined, { dateStyle: "medium" });
        return <button key={i} data-level={Math.min(3, rounds)} style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
          aria-label={label + " · " + (rounds ? independent + " of " + positions + " unaided" : "No rounds")}
          aria-current={i + 1 === today ? "date" : undefined}
          aria-pressed={i === index} onClick={() => select(i)}>{i + 1}</button>;
      })}
    </div>
    <div className={s.dayInfo} aria-live="polite">{chosen ? <>
      <strong>{date.toLocaleString(undefined, { month: "short" })} {index + 1}</strong>
      {chosen.rounds ? chosen.rounds + (chosen.rounds === 1 ? " round" : " rounds") + " · " + chosen.independent + "/" +
        chosen.positions + " unaided" : "No rounds recorded"}
    </> : "No dated rounds this month."}</div>
  </>;
}

export default function TrainingCalendar(props: Props) {
  const [date, setDate] = useState(() => new Date());
  const { from, to } = calendarMonth(date);
  const change = (step: number) => setDate(new Date(date.getFullYear(), date.getMonth() + step, 1));
  return <section className={s.panel} aria-labelledby="training-calendar">
    <h2 id="training-calendar"><CalendarDays size={19}/> Training calendar</h2>
    <div className={s.month}>
      <button aria-label="Previous month" onClick={() => change(-1)} disabled={from <= 0}><ChevronLeft size={18}/></button>
      <button title="Go to this month" onClick={() => setDate(new Date())}>
        {date.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
      </button>
      <button aria-label="Next month" disabled={to > new Date().getTime()} onClick={() => change(1)}><ChevronRight size={18}/></button>
    </div>
    <Month key={from} date={date} {...props}/>
  </section>;
}
