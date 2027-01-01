import Link from "next/link";
import { ArrowRight, ChevronDown, CircleHelp } from "lucide-react";
import { durationLabel, focusNames, type PracticeHistory, type RatingSnapshot } from "@/lib/learnTraining";
import type { SkillInsight } from "@/lib/skillInsights";
import s from "./SkillRatings.module.css";

function Delta({ entry }: { entry: RatingSnapshot }) {
  const points = entry.rating - entry.before;
  return <span className={s.delta} data-gain={points > 0}>{points > 0 ? "+" : ""}{points}</span>;
}

export function RatingChange({ entry, name }: { entry: RatingSnapshot; name?: string }) {
  return <div className={s.change}>
    {name ?? "Skill rating"} <strong>{entry.before} → {entry.rating}</strong><Delta entry={entry}/>
  </div>;
}

function Trend({ history }: { history: RatingSnapshot[] }) {
  const values = [history[0].before, ...history.map(entry => entry.rating)];
  const min = Math.min(...values);
  const range = Math.max(40, Math.max(...values) - min);
  const points = values.map((v, i) => (i * 94 / history.length) + "," + (25 - 22 * (v - min) / range));
  return <svg viewBox="-2 0 98 28" className={s.trend} role="img"
    aria-label={"Rating from " + values[0] + " to " + values.at(-1) + " over " + history.length + (history.length === 1 ? " round" : " rounds")}>
    <polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>;
}

function SkillRow({ insight, practice, suffix }: { insight: SkillInsight; practice: PracticeHistory; suffix: string }) {
  const { focus, status, skill, confidence, distinct, practiceEvidence, gameEvidence, reason } = insight;
  const latest = skill?.history.at(-1);
  const totals = practice.byFocus[focus];
  return <details className={s.row}>
    <summary className={s.grid}>
      <span className={s.name}>{focusNames[focus]}</span>
      <span className={s.score}>{skill ? <>{skill.rating}{latest && <Delta entry={latest}/>}</> : "—"}</span>
      <span className={s.chart}>{skill && <Trend history={skill.history}/>}</span>
      <span className={s.confidence}>{confidence ? <>{confidence}<span> confidence</span></> : "—"}</span>
      <span className={s.tag} data-status={status}>{status}</span>
      <ChevronDown size={16} className={s.chevron}/>
    </summary>
    <div className={s.info}>
      <div>
        {status === "Reassess" && <p>{reason}. Check this strength again with a new round.</p>}
        {skill && <div className={s.mobileTrend}><Trend history={skill.history}/></div>}
        {skill && <p>{skill.history.length === 1 ? "Last round" : "Last " + Math.min(4, skill.history.length) + " rounds"} · {practiceEvidence}</p>}
        {gameEvidence && <p>Recent game reviews · {gameEvidence}</p>}
        {totals && <p>All practice · {totals.independent}/{totals.positions} unaided across {totals.rounds} {totals.rounds === 1 ? "round" : "rounds"}</p>}
        {!!totals?.timed && <p>Average solve time · {durationLabel(totals.solveMs! / totals.timed)} per position</p>}
        {!skill && <p>Finish a round to get your first practice rating.</p>}
        {confidence === "Low" && <p>{distinct} different graded positions so far. Moderate confidence takes 6 different positions across at least 3 rounds.</p>}
      </div>
      <Link href={"/learn?tab=personal-training&focus=" + focus + suffix}>
        {status === "Reassess" ? "Reassess" : "Train"} {focusNames[focus].toLowerCase()} <ArrowRight size={15}/>
      </Link>
      {skill && <div className={s.log} aria-label="Rating history">
        {skill.history.slice(-5).reverse().map(entry => <span key={entry.roundId}>
          {entry.finishedAt ? <time dateTime={entry.finishedAt}>{new Date(entry.finishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time> : "Earlier"}
          <strong>{entry.rating}</strong><Delta entry={entry}/>
        </span>)}
      </div>}
    </div>
  </details>;
}

export default function SkillRatings({ skills, practice, suffix }: { skills: SkillInsight[]; practice: PracticeHistory; suffix: string }) {
  return <section className={s.ratings} aria-labelledby="skill-ratings">
    <div className={s.title}>
      <h2 id="skill-ratings">Skill ratings</h2>
      <details className={s.help}>
        <summary><CircleHelp size={15}/> How ratings work</summary>
        <p>Each skill starts at 1000 in Personal Training. Harder first-try solves earn more points. A hint costs fewer points than revealing the move. Wrong attempts lower the result, and recent repeats count less.</p>
        <p>Confidence grows with different graded positions and completed rounds. Strengths and weaknesses can also come from repeated patterns in reviewed games. Game replays count toward unaided results only.</p>
        <p>After 30 days away from a strong skill, you’ll see a reassessment prompt. Your rating stays the same until you practise again.</p>
      </details>
    </div>
    <p>Open a skill to see your results or start a round. These ratings are for practice only.</p>
    <div className={s.list}>
      <div className={s.grid + " " + s.head} aria-hidden>
        <span>Skill</span><span>Rating</span><span>Progress</span><span>Confidence</span><span>Status</span>
      </div>
      {skills.map(item => <SkillRow key={item.focus} insight={item} practice={practice} suffix={suffix}/>)}
    </div>
  </section>;
}
