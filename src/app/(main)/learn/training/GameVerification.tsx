import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, CircleHelp } from "lucide-react";
import { comparisonWindow, focusNames, improvementThreshold, minimumChances, minimumGames,
  type GameComparison, type GameSample } from "@/lib/learnTraining";
import { MOTIF_LABELS } from "@/types/game-review";
import s from "./GameVerification.module.css";

function metric(result: GameSample) {
  if (!result.games) return "No games yet";
  if (result.score !== undefined) return "Average score";
  return result.missed + " of " + result.opportunities + " missed";
}

function Sample({ result, label }: { result: GameSample; label: string }) {
  const value = result.score ?? (result.opportunities ? 100 * result.missed / result.opportunities : 0);
  return <div className={s.sample}>
    <span>{label}</span>
    <strong>{result.games ? Math.round(value * 10) / 10 + (result.score === undefined ? "%" : "/100") : "—"}</strong>
    <div aria-hidden><i style={{ width: value + "%" }}/></div>
    <small>{metric(result)}{result.games > 0 && <> · {result.games} {result.games === 1 ? "game" : "games"}</>}</small>
  </div>;
}

function explanation(report: GameComparison) {
  const { before, after, gain, recent, status } = report;
  const scores = before.score !== undefined || after.score !== undefined ||
    ["development", "safety", "activity", "space", "endgame"].includes(report.focus);
  if (gain === undefined) {
    const missingBefore = before.games < minimumGames || (!scores && before.opportunities < minimumChances);
    const when = missingBefore ? "before training" : "after training";
    return "For a comparison, review at least " + minimumGames + " games played " + when +
      (scores ? " with a score for this skill." : " with " + minimumChances + " or more matching chances in total.");
  }
  const change = gain === 0 ? "No overall change."
    : (scores ? "Average score " : "Miss rate ") + ((gain > 0) === scores ? "up " : "down ") +
      Math.abs(gain) + (scores ? " " : " percentage ") + (Math.abs(gain) === 1 ? "point." : "points.");
  if (recent) {
    const value = recent.score === undefined ? "missed " + recent.missed + " of " + recent.opportunities + " chances"
      : "averaged " + Math.round(recent.score) + "/100";
    return change + (status === "Recurring" ? " After improving, you " : " You ") +
      value + " in the last " + recent.games + " relevant games. This moves the skill up your practice list.";
  }
  return change + (status === "Improving" ? " The improvement held up in recent games." : "");
}

type Props = { reports?: GameComparison[]; guest: boolean; signIn: () => void; suffix: string };

export default function GameVerification({ reports = [], guest, signIn, suffix }: Props) {
  const [selected, setSelected] = useState("");
  const report = reports.find(row => (row.motif ?? row.focus) === selected) ?? reports[0];
  return <section className={s.section} aria-labelledby="game-progress">
    <div className={s.heading}>
      <h2 id="game-progress">Progress in games</h2>
      <details>
        <summary><CircleHelp size={15}/> How it works</summary>
        <p>We compare your side of up to {comparisonWindow} relevant games before and {comparisonWindow} after your first recorded
          round in each skill. We use the date played. Games without a date and date-only PGNs from the day you trained are excluded.</p>
        <p>For tactics, a lower miss rate is better. We count chances in the recommended line. Other skills use the average review
          score out of 100, where higher is better. Each period needs {minimumGames} relevant games and tactics need {minimumChances} chances per period.</p>
        <p>A gain of {improvementThreshold} points that holds up in recent games lowers practice priority. Repeated slips raise it again.
          Due reviews still come first. Practice ratings are calculated separately.</p>
      </details>
    </div>
    {!report ? <p>{guest ? <button onClick={signIn}>Sign in to compare your games before and after training <ArrowRight size={14}/></button>
      : <>Finish a round, then <Link href="/games">review your games</Link> to see which skills carry over.</>}</p>
      : <div className={s.card}>
        <div className={s.top}>
          <select aria-label="Compare a trained skill or tactic" value={report.motif ?? report.focus} onChange={e => setSelected(e.target.value)}>
            {reports.map(item => <option value={item.motif ?? item.focus} key={item.motif ?? item.focus}>
              {item.motif ? MOTIF_LABELS[item.motif] : focusNames[item.focus]} · {item.status}
            </option>)}
          </select>
          <small>First trained <time dateTime={report.trainedAt}>{new Date(report.trainedAt).toLocaleDateString(undefined,
            { month: "short", day: "numeric", year: "numeric" })}</time></small>
        </div>
        <div className={s.comparison} aria-live="polite">
          <Sample result={report.before} label="Before training"/>
          <Sample result={report.after} label="After training"/>
          <div className={s.note}>
            <strong data-status={report.status}>{report.status}</strong>
            <p>{explanation(report)}</p>
          </div>
        </div>
        <div className={s.links}>
          <Link href={report.latestGameId ? "/games/" + report.latestGameId + "/review" : "/games"}>
            {report.latestGameId ? "Latest matching game" : "Review a game"} <ArrowUpRight size={14}/>
          </Link>
          <Link href={"/learn?tab=personal-training&focus=" + report.focus + suffix} title={focusNames[report.focus]}>
            Train this skill <ArrowRight size={14}/>
          </Link>
        </div>
      </div>}
  </section>;
}
