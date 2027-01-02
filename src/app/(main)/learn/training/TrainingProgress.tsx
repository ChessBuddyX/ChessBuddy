import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Award, ChartNoAxesCombined, Check, ChevronLeft, ChevronRight, MessageCircle, Trophy } from "lucide-react";
import { chatBuddyName, useAskLearnQuestion, useBuddy } from "@/app/components/useBuddy";
import { milestonePraise } from "@/app/buddyChat";
import { useToTReaction } from "@/app/components/useToTReaction";
import { useTheme } from "@/app/useTheme";
import { durationLabel, focuses, focusNames, type Focus, type RatingSnapshot, type TrainingData } from "@/lib/learnTraining";
import { assessSkill } from "@/lib/skillInsights";
import { mastery, masteryProgress, milestones, type CalendarRound } from "@/lib/trainingProgress";
import TrainingCalendar from "./TrainingCalendar";
import learn from "../learn.module.css";
import s from "./TrainingProgress.module.css";

const overview = "/learn?tab=personal-training";

function useCoachName() {
  const { completed, preferences } = useTheme();
  return chatBuddyName(useBuddy(), completed, preferences);
}

export function MilestoneCelebration({ titles }: { titles: string[] }) {
  const name = useCoachName();
  useToTReaction(undefined, undefined, !!titles.length);
  if (!titles.length) return null;
  return <div className={s.celebration} role="status">
    <Trophy size={24}/><div><strong>{titles.join(" · ")}</strong>
      <span>{name} · {milestonePraise[name]}</span>
    </div>
  </div>;
}

function History({ history }: { history: RatingSnapshot[] }) {
  const gradient = useId();
  const [metric, setMetric] = useState<"Rating" | "Accuracy">("Rating");
  const [selected, setIndex] = useState<number>();
  const index = Math.min(selected ?? history.length - 1, history.length - 1);
  if (!history.length) return <div className={s.empty}>
    <ChartNoAxesCombined size={34}/>
    <strong>Start your first rated round</strong>
    <p>Your rating and unaided accuracy will appear here after a graded position.</p>
  </div>;
  const rating = metric === "Rating";
  const values = history.map(row => rating ? row.rating : Math.round(row.independent / row.positions * 100));
  const value = (n: number) => n + (rating ? "" : "%");
  const baseline = rating && history.length === 1;
  const plotted = baseline ? [history[0].before, ...values] : values;
  const low = rating ? Math.floor((Math.min(...plotted) - 10) / 10) * 10 : 0;
  const high = rating ? Math.ceil((Math.max(...plotted) + 10) / 10) * 10 : 100;
  const x = (i: number) => plotted.length === 1 ? 200 : 6 + 388 * i / (plotted.length - 1);
  const y = (n: number) => 6 + 128 * (high - n) / (high - low);
  const points = plotted.map((n, i) => x(i) + "," + y(n)).join(" ");
  const highlighted = baseline ? 1 : index;
  const row = history[index];
  const gain = values[index] - (rating ? row.before : values[Math.max(0, index - 1)]);
  const date = row.finishedAt ? new Date(row.finishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Undated";
  function inspect(clientX: number, rect: DOMRect) {
    const fraction = ((clientX - rect.left) / rect.width * 400 - 6) / 388;
    setIndex(Math.max(0, Math.min(history.length - 1, Math.round(fraction * (history.length - 1)))));
  }
  return <>
    <div className={s.metrics}>
      <div aria-live="polite"><strong>{value(values[index])}</strong>
        {(rating || index > 0) && <span data-positive={gain > 0}>{gain > 0 ? "+" : ""}{gain}{rating ? "" : " pp"}</span>}
      </div>
      <div role="group" aria-label="Progress metric">
        {(["Rating", "Accuracy"] as const).map(label => <button key={label} onClick={() => setMetric(label)}
          aria-pressed={metric === label}>{label}</button>)}
      </div>
    </div>
    <div className={s.plot}>
      <div aria-hidden><span>{value(high)}</span><span>{value((high + low) / 2)}</span><span>{value(low)}</span></div>
      <svg viewBox="0 0 400 140" preserveAspectRatio="none" role="img"
        aria-label={metric + " over " + history.length + (history.length === 1 ? " rated round" : " rated rounds") +
          ", from " + value(plotted[0]) + " to " + value(plotted.at(-1)!)}
        onPointerMove={e => inspect(e.clientX, e.currentTarget.getBoundingClientRect())}
        onClick={e => inspect(e.clientX, e.currentTarget.getBoundingClientRect())}>
        <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".25"/>
          <stop offset="100%" stopColor="currentColor" stopOpacity=".01"/>
        </linearGradient></defs>
        {[6, 70, 134].map(h => <line key={h} x1="0" y1={h} x2="400" y2={h} stroke="var(--border)" strokeDasharray="4 4"/>)}
        {plotted.length > 1 && <>
          <polygon points={"6,134 " + points + " 394,134"} fill={"url(#" + gradient + ")"}/>
          <polyline points={points} stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" fill="none"/>
        </>}
        <line x1={x(highlighted)} y1={6} x2={x(highlighted)} y2={134} stroke="currentColor" opacity=".5"/>
        {plotted.map((n, i) => <circle key={i} cx={x(i)} cy={y(n)} r={i === highlighted ? 5 : 2.5}
          fill={i === highlighted ? "var(--neo-base)" : "currentColor"} stroke="currentColor" strokeWidth="2"/>)}
      </svg>
    </div>
    <div className={s.readout}>
      <button aria-label="Previous rated round" disabled={!index} onClick={() => setIndex(index - 1)}><ChevronLeft size={18}/></button>
      <span aria-live="polite">{date} · {row.independent}/{row.positions} unaided</span>
      <button aria-label="Next rated round" disabled={index === history.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight size={18}/></button>
    </div>
    <p>{history.length === 1 ? baseline ? "Starting rating " + plotted[0] : "One rated round"
      : "Recent round " + (index + 1) + " of " + history.length} · Graded positions only</p>
  </>;
}

function Milestones({ data, focus }: { data: TrainingData; focus: Focus }) {
  const awards = milestones(data);
  const progress = masteryProgress(data.ratings?.[focus]);
  const earned = mastery(data.ratings, data.mastered);
  return <section className={s.panel} aria-labelledby="milestones">
    <h2 id="milestones"><Trophy size={19}/> Milestones</h2>
    <ul className={s.badges}>
      {awards.slice(0, 3).map(item => <li key={item.title} data-earned={item.value >= item.goal}>
        <Award size={22}/><div><strong>{item.title}</strong><p>{item.description}</p></div>
        {item.value >= item.goal ? <Check size={18} aria-label="Earned"/> : <span>{item.value}/{item.goal}</span>}
      </li>)}
    </ul>
    <div className={s.mastery}>
      <strong>Practice mastery · {earned.length}/{focuses.length}</strong>
      {!!earned.length && <p className={s.earned}>{earned.map(key => focusNames[key]).join(" · ")}</p>}
      <p>Complete 6 rated rounds, play 9 different graded boards and solve at least 85% unaided across your last 4 rated rounds in a skill.</p>
      <div><strong>{focusNames[focus]}</strong>{earned.includes(focus) ? "Earned" :
        Math.min(6, progress.rounds) + "/6 rounds · " + Math.min(9, progress.boards) + "/9 boards · " +
        (progress.total ? Math.floor(100 * progress.solved / progress.total) + "%" : "—")}</div>
    </div>
  </section>;
}

type Props = { data: TrainingData; guest: boolean; archive?: CalendarRound[]; suffix: string; now: number };
export default function TrainingProgress({ data, guest, archive, suffix, now }: Props) {
  const { practice, rounds, ratings } = data;
  const [focus, select] = useState<Focus>(() => rounds.at(-1)?.focus ?? focuses.find(key => ratings?.[key]) ?? "offensive");
  const buddy = useCoachName();
  const ask = useAskLearnQuestion();
  const current = assessSkill(data, focus, now);
  const maximum = Math.max(1000, ...focuses.map(key => ratings?.[key]?.rating ?? 0));
  const earned = mastery(ratings, data.mastered);
  const trained = focuses.filter(key => ratings?.[key]).length;
  const totals = [
    ["Rounds", practice.rounds], ["Unaided solves", practice.independent + "/" + practice.positions],
    ["Accuracy", practice.positions ? Math.round(100 * practice.independent / practice.positions) + "%" : "—"],
    ["Average time", practice.timed ? durationLabel(practice.solveMs! / practice.timed) : "—"],
  ];
  return <section className={s.dashboard} id="training" aria-labelledby="training-progress">
    <div className={s.heading}>
      <div><h1 id="training-progress">My progress</h1><p>{guest ? "Personal Training · This guest session" : "Personal Training · All recorded rounds"}</p></div>
      <Link className={learn.primary} href={overview + "&focus=mixed" + suffix}>Start mix <ArrowRight size={16}/></Link>
    </div>
    <dl className={s.totals}>{totals.map(([label, number]) => <div key={label}><dt>{label}</dt><dd>{number}</dd></div>)}</dl>
    <div className={s.grid}>
      <section className={s.panel} aria-labelledby="skill-chart">
        <h2 id="skill-chart"><ChartNoAxesCombined size={19}/> Skill ratings <small>{trained}/{focuses.length} rated</small></h2>
        <p>Choose a skill to explore its history.</p>
        <div className={s.skills}>
          {focuses.map(key => {
            const rating = ratings?.[key]?.rating;
            return <button key={key} aria-pressed={focus === key} onClick={() => select(key)}>
              <span>{focusNames[key]}{earned.includes(key) && <Award size={14} aria-label="Practice mastery"/>}</span>
              <span aria-hidden><i style={{ width: ((rating ?? 0) / maximum) * 100 + "%" }}/></span>
              <strong>{rating ?? "—"}</strong>
            </button>;
          })}
        </div>
      </section>
      <section className={s.panel + " " + s.detail} aria-labelledby="skill-history">
        <h2 id="skill-history">{focusNames[focus]}</h2>
        <p>{current.status}{current.confidence && " · " + current.confidence + " confidence"}</p>
        <History key={focus} history={current.skill?.history ?? []}/>
        <div className={s.actions}>
          <button onClick={() => ask("How am I progressing in " + focusNames[focus].toLowerCase() +
            " in Personal Training, and what should I practise next?", { trainingFocus: focus })}><MessageCircle size={16}/> Ask {buddy}</button>
          <Link href={overview + "&focus=" + focus + suffix}>Train this skill <ArrowRight size={15}/></Link>
        </div>
      </section>
      <TrainingCalendar rounds={rounds} archive={archive} loadArchive={!guest && practice.rounds > rounds.length}/>
      <Milestones data={data} focus={focus}/>
    </div>
  </section>;
}
