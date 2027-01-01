import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChartNoAxesCombined, Check, ChevronRight, Lightbulb, Play, Shuffle, Target } from "lucide-react";
import { playerStorage } from "@/app/playerStorage";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { planFor, positionFacts } from "../position-coach/positionPlan";
import LessonBoard from "@/app/components/learn/LessonBoard";
import { bySkill, durationLabel, focusNames, historyLimit, practiceHistory, sessionLengths, solveTime,
  type PracticeData, type SessionLength, type TrainingData, type TrainingRound } from "@/lib/learnTraining";
import { rateRounds } from "@/lib/skillRatings";
import { calendarRound, mastery, newMilestones, type CalendarRound } from "@/lib/trainingProgress";
import TrainingProgress, { MilestoneCelebration } from "./TrainingProgress";
import { activeReviews, reconcileReviews } from "@/lib/learnRevisions";
import { Diagram } from "../TechniqueCatalog";
import { independent, planOptions } from "./selection";
import { buildSession, type Session } from "./session";
import { PuzzleBoard, useSolveClock, SolveClock } from "./SessionBoard";
import { usePlayback } from "@/app/components/learn/usePlayback";
import { trainingSetup } from "./setup";
import SkillRatings, { RatingChange } from "./SkillRatings";
import GameVerification from "./GameVerification";
import { ReviewSchedule, reviewDate, reviewLabel, useReviewClock } from "./ReviewSchedule";
import learn from "../learn.module.css";
import s from "./Training.module.css";

const endpoint = "/api/learn/training";
const key = "learn.history";
const overview = "/learn?tab=personal-training";

type GuestHistory = PracticeData & { seen: string[]; archive?: CalendarRound[] };
function guestHistory(): GuestHistory {
  const stored = playerStorage.getItem(key);
  if (stored) {
    const history: GuestHistory = JSON.parse(stored);
    return { ...history, ratings: history.ratings ?? rateRounds(history.rounds),
      revisions: history.revisions ?? activeReviews(reconcileReviews([], history.rounds, history.practice.rounds)) };
  }
  const rounds: TrainingRound[] = JSON.parse(playerStorage.getItem("learn.rounds") ?? "[]");
  return { rounds, practice: practiceHistory(rounds), ratings: rateRounds(rounds), seen: rounds.map(round => round.id),
    revisions: activeReviews(reconcileReviews([], rounds, rounds.length)) };
}

async function load(guest: boolean): Promise<TrainingData> {
  if (guest) {
    const puzzles = await fetch("/api/public/woodpecker").then(async response =>
      response.ok ? (await response.json()).guestPack : []).catch(() => []);
    return { ...guestHistory(), puzzles, reviewed: 0, signals: [], games: { reviewed: 0, byFocus: {} } };
  }
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) throw new Error("Training unavailable");
  return response.json();
}

async function record(guest: boolean, round: TrainingRound, puzzles: TrainingData["puzzles"]): Promise<PracticeData> {
  if (guest) {
    const history = guestHistory();
    const { rounds, practice, ratings, seen, revisions = [], archive = [] } = history;
    if (seen.includes(round.id)) return history;
    const result = { ...round, finishedAt: new Date().toISOString() };
    const nextRatings = rateRounds([result], ratings, puzzles);
    const updated = {
      rounds: [...rounds, result].slice(-historyLimit),
      practice: practiceHistory([round], practice),
      ratings: nextRatings,
      mastered: mastery(nextRatings, mastery(ratings, history.mastered)),
      archive: rounds.length === historyLimit ? [...archive, calendarRound(rounds[0])] : archive,
      revisions: activeReviews(reconcileReviews(revisions, [...rounds, result], practice.rounds + 1, practice.rounds, puzzles)),
      seen: [...seen, round.id],
    };
    playerStorage.setItem(key, JSON.stringify(updated));
    return updated;
  }
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(round), keepalive: true,
  });
  if (!response.ok) throw new Error("Training save failed");
  return response.json();
}

type Props = { guest: boolean; completed: string[]; detail?: boolean; focus?: string | null; initialLength?: SessionLength; progress?: boolean };

export default function Training({ guest, completed, detail, focus, initialLength = 3, progress }: Props) {
  const { prompt } = useGuest();
  const [data, setData] = useState<TrainingData & { archive?: CalendarRound[] }>();
  const [selected, setSelected] = useState(0);
  const [length, setLength] = useState(initialLength);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const now = useReviewClock(data, !!focus);
  useEffect(() => {
    let active = true;
    load(guest).then(result => { if (active) setData(result); }, () => { if (active) setError(true); });
    return () => { active = false; };
  }, [guest, retry]);

  if (!data) return (
    <div id="training" className={s.loading} role="status">
      {error ? <>Couldn’t load your training. <button onClick={() => { setError(false); setRetry(retry + 1); }}>Try again</button></>
        : "Preparing your training…"}
      {focus && <Link className={learn.back} href="/learn"><ArrowLeft size={15}/> Learn</Link>}
    </div>
  );
  const suffix = length === 3 ? "" : "&length=" + length;
  if (progress) return <TrainingProgress data={data} guest={guest} archive={data.archive}
    suffix={suffix} now={now}/>;
  const options = planOptions(data, completed, now);
  const signal = options.find(item => item.focus === focus) ?? options[selected];
  const plan = buildSession(options, completed, data.rounds, length, focus === "mixed" ? "mixed" : signal.focus);
  const { first, lesson, last } = plan;
  if (focus) return <Round key={focus + data.rounds.at(-1)?.id} plan={plan} guest={guest} previous={data}
    again={updated => setData({ ...data, ...updated })}/>;
  const due = options.reduce((sum, option) => sum + option.reviews.length, 0);
  const weak = options.find(option => option.gamePriority === 1) ??
    options.find(option => option.gamePriority === 0 && option.insight.status === "Weakness");

  return (
    <section className={s.training} id="training" aria-label="Your training" data-detail={detail}>
      <header>
        {detail ? <h1>Personal Training</h1> : <h2>Your training</h2>}
        <Link className={s.progressLink} href={overview + "&view=progress" + suffix}><ChartNoAxesCombined size={16}/> My progress</Link>
        {data.reviewed ? <Link href="/games">Based on {data.reviewed} reviewed {data.reviewed === 1 ? "game" : "games"} <ArrowUpRight size={14}/></Link>
          : guest ? <button onClick={() => prompt("progress")}>Based on this session · Sign in to use your games</button>
            : <Link href="/games">Review a game to find patterns in your play <ArrowUpRight size={14}/></Link>}
      </header>
      {detail && <>
        <div className={s.session}>
          <div className={s.mixCopy}>
            <h2><Shuffle size={20}/> Adaptive mix</h2>
            <p>{due ? due + (due === 1 ? " review due. " : " reviews due. ") : ""}
              {weak ? "Work on " + focusNames[weak.focus].toLowerCase() + " alongside other skills."
                : "Combine skills, revisit misses and try new challenges."}</p>
          </div>
          <div className={s.length}>
            <span>Positions</span>
            <div role="group" aria-label="Session length">
              {sessionLengths.map(n => <button key={n} aria-pressed={length === n} onClick={() => setLength(n)}>{n}</button>)}
            </div>
          </div>
          <Link href={overview + "&focus=mixed" + suffix} className={learn.primary}>Start mix <ArrowRight size={16}/></Link>
        </div>
        <h2 className={s.specific}>Train one skill</h2>
      </>}
      <div className={s.layout}>
        <div className={s.choices} role="group" aria-label="Training focus">
          {options.slice(0, 3).map((item, index) => (
            <button key={item.focus} aria-pressed={signal.focus === item.focus} onClick={() => setSelected(index)}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div><strong>{focusNames[item.focus]}</strong><small>{item.evidence}</small></div>
              <ChevronRight size={16}/>
            </button>
          ))}
          {detail ? <select aria-label="Choose a training focus" value={selected < 3 ? "" : selected} onChange={e => setSelected(Number(e.target.value))}>
            <option disabled value="">Choose another skill</option>
            {options.map((item, i) => <option key={item.focus} value={i}>{focusNames[item.focus]}</option>)}
          </select> : <Link href={overview}>All training &amp; results <ArrowRight size={14}/></Link>}
        </div>
        <div className={s.preview} aria-live="polite">
          <div className={s.art}><Diagram fen={first.exercise.fen}/></div>
          <div className={s.copy}>
            <span className={s.kicker}><Target size={15}/> {length} positions · {first.review ? reviewLabel(first.review) : first.label}</span>
            <h3>{first.title}</h3>
            {detail && (signal.games > 0 || selected >= 3) && <small>{focusNames[signal.focus]} · {signal.evidence}{!first.reviewOf && signal.games > 0 &&
              !signal.gamePriority && signal.insight.status !== "Strength" && signal.insight.status !== "Reassess" && signal.insight.status !== "Weakness" &&
              " across " + signal.games + (signal.games === 1 ? " game" : " games")}</small>}
            <p>{first.reviewOf ? (first.exercise.id === first.reviewOf
              ? "Try the position again without help. An unaided solve moves the review forward."
              : "Try the same idea on a different board. Can you find the move without help?")
              : signal.challenge ? "You’ve been consistent here. Test this strength at a higher difficulty."
              : signal.gamePriority === 1 ? "This skill slipped in recent games. Work through a new set to practise it again."
              : signal.insight.status === "Reassess" ? "It’s been a while since you practised this strength. See how much you remember."
              : first.gameId ? "Replay a missed chance, then practise the same skill on new boards."
              : last ? independent(last) === last.answers.length ? "You solved every position unaided. Try a fresh set."
                : "Revisit tricky ideas and build up to a fresh test."
                : first.concept}</p>
            <div className={s.actions}>
              <Link href={overview + "&focus=" + signal.focus + suffix} className={learn.primary}>
                <Play size={14} fill="currentColor"/> {first.reviewOf ? "Review now" : "Train now"}
              </Link>
              <Link href={lesson.href} title={lesson.title}>{first.gameId ? lesson.title : "Related lesson"} <ArrowUpRight size={14}/></Link>
            </div>
          </div>
        </div>
      </div>
      {detail && <ReviewSchedule items={data.revisions ?? []} now={now} guest={guest} suffix={suffix}/>}
      {detail && <GameVerification reports={data.verification} guest={guest} suffix={suffix} signIn={() => prompt("progress")}/>}
      {detail && <SkillRatings skills={options.map(item => item.insight)} practice={data.practice} suffix={suffix}/>}
      {detail && <div className={s.history}>
        <h2>Recent rounds</h2>
        {data.practice.rounds > 0 && <p>
          {guest ? "This session" : "All recorded practice"} · {data.practice.rounds} {data.practice.rounds === 1 ? "round" : "rounds"}
          {" · "}{data.practice.independent} of {data.practice.positions} positions solved unaided
          {!!data.practice.timed && <> · {durationLabel(data.practice.solveMs! / data.practice.timed)} average</>}
        </p>}
        {data.rounds.length ? <ol>{data.rounds.slice(-5).reverse().map(round => (
          <li key={round.id}>
            <Link href={overview + "&focus=" + (round.mixed ? "mixed" : round.focus) + "&length=" + round.answers.length}>
              {round.mixed ? "Adaptive mix" : focusNames[round.focus]} <ChevronRight size={15}/></Link>
            <span>{independent(round)}/{round.answers.length} unaided · {Math.round(independent(round) / round.answers.length * 100)}%
              {solveTime(round) !== undefined && " · " + durationLabel(solveTime(round)!)}</span>
            <div aria-hidden>{round.answers.map(item => <i key={item.id} data-solved={item.independent}/>)}</div>
          </li>
        ))}</ol> : <p>Finish a round to see which positions you solved without a hint or retry.</p>}
      </div>}
    </section>
  );
}

function Round({ plan, guest, again, previous }: {
  plan: Session; guest: boolean; again: (data: PracticeData) => void; previous: TrainingData;
}) {
  const [used, setUsed] = useState([plan.first]);
  const [hint, setHint] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const assisted = hint > 0 || mistakes > 0;
  const [answers, setAnswers] = useState<TrainingRound["answers"]>([]);
  const [finished, setFinished] = useState<TrainingRound>();
  const [saved, setSaved] = useState<PracticeData | null>();
  const [summary, setSummary] = useState(false);
  const current = used[used.length - 1];
  const { focus, review } = current;
  const exercise = useMemo(() => {
    const step = current.exercise;
    if (!current.gameId) return current.puzzle ? step : { ...step, ...trainingSetup(step) };
    const { reason } = planFor(positionFacts(step.fen), {
      uci: step.move, pv: [step.move], mate: null,
    });
    return { ...step, explanation: step.explanation + " " + reason };
  }, [current]);
  const setup = current.puzzle ?? exercise;
  const { playback, setPhase } = usePlayback(!!setup.initialFen && !!setup.lastMove && setup.initialFen !== setup.fen);
  const time = useSolveClock(exercise.id, playback === "ready" && answers.length < used.length);

  async function save(round: TrainingRound) {
    setSaved(undefined);
    try { setSaved(await record(guest, round, previous.puzzles)); }
    catch { setSaved(null); }
  }

  function solve() {
    if (answers.length === used.length) return;
    const next = [...answers, { id: current.exercise.id, independent: !assisted, hint, mistakes, ms: time(), focus,
      reviewOf: current.reviewOf, reviewRound: current.reviewRound }];
    setAnswers(next);
    if (next.length === plan.length) {
      const round = { id: crypto.randomUUID(), focus: plan.first.focus, mixed: plan.mixed, answers: next };
      setFinished(round);
      void save(round);
    }
  }

  function advance() {
    if (finished) return setSummary(true);
    const pick = plan.next(answers, used);
    setUsed([...used, pick]);
    setPhase("opening");
    setMistakes(0);
    setHint(0);
  }

  const back = <Link className={learn.back} href={overview + (plan.length === 3 ? "" : "&length=" + plan.length)}>
    <ArrowLeft size={15}/> Your training</Link>;
  if (summary && finished) {
    const score = independent(finished);
    const total = solveTime(finished)!;
    const changes = bySkill(finished).flatMap(part => {
      const entry = saved?.ratings?.[part.focus]?.history.find(entry => entry.roundId === finished.id);
      return entry ? [<RatingChange key={part.focus} entry={entry} name={plan.mixed ? focusNames[part.focus] : undefined}/>] : [];
    });
    return <section className={s.results}>
      {back}
      <span className={s.kicker}><Check size={16}/> Round complete · {plan.mixed ? "Adaptive mix" : focusNames[focus]}</span>
      <h1>{score} of {plan.length} solved unaided</h1>
      {saved && <MilestoneCelebration titles={newMilestones(previous, saved)}/>}
      <div className={s.totals}>
        <span>Accuracy<strong>{Math.round(score * 100 / plan.length)}%</strong></span>
        <span>Solve time<strong>{durationLabel(total)}</strong></span>
        <span>Average<strong>{durationLabel(total / plan.length)}</strong></span>
      </div>
      <p>{score === plan.length ? "You solved every position on your first try."
        : "We’ll bring back the ideas you needed help with."}</p>
      {changes.length > 2 ? <details className={s.breakdown}>
        <summary>Skill ratings · {changes.length} skills</summary>
        {changes}
      </details> : changes}
      <details className={s.breakdown} open={plan.length === 3}>
        <summary>Position details · {plan.length}</summary>
        <ul>{used.map((item, i) => {
          const next = saved?.revisions?.find(r => r.exerciseId === (item.reviewOf ?? item.exercise.id));
          const { hint, mistakes, independent, ms } = answers[i];
          const help = [hint === 2 ? "Move shown" : hint ? "Hint" : "",
            mistakes ? mistakes + (mistakes === 1 ? " retry" : " retries") : ""].filter(Boolean).join(" · ");
          return <li key={item.exercise.id}>
            <div>
              <Link href={item.href}>{item.puzzle ? "Library · " + item.puzzle.rating : item.title}
                {item.exercise.strategy?.stage === "Test" && " · Test"} <ArrowUpRight size={15}/></Link>
              <small className={s.rowTime}>{focusNames[item.focus]} · {durationLabel(ms!)}</small>
              {next ? <small>Next review · {reviewDate(next.dueAt)}</small>
                : item.reviewOf && saved && <small>Review complete</small>}
            </div>
            <span>{independent ? <><Check size={15}/> Unaided</> : <><Lightbulb size={15}/> {help}</>}</span>
          </li>;
        })}</ul>
      </details>
      {used.some(p => p.gameId) && <p>Game replays count toward your result. Only graded positions change your skill rating.</p>}
      {used.some((p, i) => p.gameId && !answers[i].independent) && saved &&
        <p>We scheduled the follow-up drill so you can revisit the idea even if the game is removed.</p>}
      {saved === null ? <div role="alert">Couldn’t save this round. <button onClick={() => void save(finished)}>Retry save</button></div>
        : !saved ? <span role="status">Saving round…</span> : <div className={s.actions}>
          <button className={learn.primary} onClick={() => again(saved)}>Train again <ArrowRight size={16}/></button>
          <Link href={overview + "&view=progress&length=" + plan.length}>My progress <ChartNoAxesCombined size={14}/></Link>
          <Link href={plan.lesson.href}>Study {plan.lesson.title} <ArrowUpRight size={15}/></Link>
        </div>}
    </section>;
  }

  function assistance(reason: "wrong" | "hint" | "reveal") {
    if (reason === "wrong") setMistakes(value => Math.min(99, value + 1));
    else setHint(value => Math.max(value, reason === "hint" ? 1 : 2));
  }
  const extra = <div className={s.why}><strong>Why this position?</strong> {current.reason}</div>;
  const action = <button className={learn.primary} onClick={advance}>
    {finished ? "See results" : plan.reviews[used.length] ? "Next review" : assisted ? "Guided follow-up" : "Next challenge"}
    <ArrowRight size={16}/>
  </button>;
  return (
    <>
      <div className={learn.lessonHeading} data-strategy="true">
        <div>
          <div className={learn.lessonMeta}>{back}<span className={learn.eyebrow}>{focusNames[focus]} · {review ? reviewLabel(review) : current.label}</span></div>
          <h1>{current.title}</h1>
        </div>
        <div className={learn.counter}>
          {current.gameId && <Link href={current.href} className={learn.back}>Game review <ArrowUpRight size={14}/></Link>}
          <SolveClock key={current.exercise.id} elapsed={time} final={answers[used.length - 1]?.ms}/>
          <span>Position {used.length} of {plan.length}</span>
        </div>
      </div>
      {current.puzzle
        ? <PuzzleBoard key={current.exercise.id} puzzle={current.puzzle} playback={playback} onReply={() => setPhase("reply")}
          onAssisted={assistance} onSolved={solve} extra={extra}>{action}</PuzzleBoard>
        : <LessonBoard exercise={exercise} concept={current.concept} playstyle={current.style} extra={extra}
          opening={playback === "opening"} waiting={playback !== "ready"}
          fromGame={!!current.gameId} onAssisted={assistance} onSolved={solve}>{action}</LessonBoard>}
    </>
  );
}
