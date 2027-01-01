import { useEffect, useState } from "react";
import { useAppRouter } from "@/app/useAppRouter";
import {
  Check, Crown, Flag, Flame, Heart, Timer, X, Zap,
} from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import ActionDialog from "@/app/components/ActionDialog";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { useGameExit } from "@/app/hooks/useGameExit";
import RushBuddy from "./RushBuddy";
import {
  bossSeconds, multiplier, ratingRange, roundType, startingLives, type Action, type Duration, type Run,
} from "./game";
import styles from "./Rush.module.css";

type Send = (action: Action) => void;

function turnMessage({ phase, history, round }: Run) {
  if (phase === "reply") return "Correct!";
  if (phase === "feedback") {
    const missed = history.at(-1)?.missed;
    if (missed) return `Missed · Best was ${missed.best}`;
    return round.kind === "boss" ? "Boss defeated!" : "Solved!";
  }
  return round.side === "white" ? "White to move" : "Black to move";
}

function Clock({ run, minutes, send }: { run: Run; minutes: Duration; send: Send }) {
  const { deadline, remaining, phase } = run;
  const [left, setLeft] = useState(remaining);
  const ticking = phase === "play" || phase === "reply";
  useEffect(() => {
    if (!ticking) return;
    let timer: number;
    function tick() {
      const ms = deadline - Date.now();
      if (ms <= 0) return send({ type: "tick" });
      setLeft(ms);
      timer = window.setTimeout(tick, Math.min(ms, 200));
    }
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [deadline, ticking, send]);
  const ms = ticking ? left : remaining;
  const seconds = Math.ceil(ms / 1000);
  return <div className={styles.clock} data-urgent={seconds <= 10}>
    <span><Timer /> Time</span>
    <strong role="timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>
    <div aria-hidden><div style={{ width: `${Math.min(1, ms / (minutes * 60000)) * 100}%` }} /></div>
  </div>;
}

function Progress({ run, number }: { run: Run; number: number }) {
  const start = Math.floor((number - 1) / 10) * 10;
  const solved = run.history.filter(result => result.earned).length;
  return <section className={styles.progress} aria-label="Run progress">
    <div><span>{solved} solved</span><span><Crown size={16} /> Boss #{start + 10}</span></div>
    <ol>
      {Array.from({ length: 10 }, (_, index) => {
        const n = start + index + 1;
        const result = run.history[n - 1];
        const type = roundType(n);
        const Icon = result ? result.earned ? Check : X : type === "boss" ? Crown : null;
        return <li key={n} aria-current={n === number && !result ? "step" : undefined}
          aria-label={`Puzzle ${n}, ${result ? result.earned ? "solved" : "missed" : type}`}
          data-state={result ? result.earned ? "solved" : "miss" : type}>
          {Icon ? <Icon size={15} /> : n}
        </li>;
      })}
    </ol>
    <div><span>Best combo <b>{run.bestCombo}</b></span><span>Boss streak <b>{run.bossStreak}</b></span></div>
  </section>;
}

export default function RushBoard({ run, minutes, send, leave }: {
  run: Run; minutes: Duration; send: Send; leave: () => void;
}) {
  const { phase, round, lives, history, score, combo } = run;
  const router = useAppRouter();
  const { guest } = useGuest();
  const { intent, ask } = useGameExit({ enabled: !guest, warnOnUnload: !guest, navigate: router.push });
  const feedback = phase === "feedback" ? history.at(-1) : undefined;
  const number = history.length + (feedback ? 0 : 1);
  const boss = round.kind === "boss";
  const title = boss ? "Boss puzzle" : "Puzzle";
  const range = ratingRange(number);
  let detail = `Rating ${round.rating}`;
  if (boss) detail += ` (+${round.bossIncrease})`;
  if (feedback?.earned && boss) detail = round.bonus ? `+${round.bonus} streak` : "Triple points";
  if (feedback?.missed) detail = feedback.lifeCost ? "Penalty" : "Protected";
  const reward = feedback?.missed
    ? feedback.lifeCost === 0 ? "No life lost" : "−1 life"
    : `+${round.points + round.bonus + round.buddyBonus} pts`;

  useEffect(() => {
    if (phase !== "reply" && phase !== "feedback") return;
    const delay = phase === "reply" ? 300 : feedback?.missed || boss || feedback?.perk ? 1100 : 550;
    const timer = window.setTimeout(() => send({ type: phase === "reply" ? "reply" : "advance" }), delay);
    return () => window.clearTimeout(timer);
  }, [phase, feedback, boss, send]);

  return <div className={styles.arena} data-rush-active="" data-boss={boss}>
    <header className={styles.runHeader}>
      <h1 className={run.buddy ? "sr-only" : undefined}><Zap size={20} fill="currentColor" /> Puzzle Rush</h1>
      {run.buddy && <RushBuddy name={run.buddy} run={run} />}
      <button disabled={phase === "feedback"} onClick={() => ask({})}><Flag size={15} /> End run</button>
    </header>
    <div className={styles.stats}>
      <Clock key={number} run={run} minutes={minutes} send={send} />
      <div><span><Zap /> Score</span><strong>{score.toLocaleString("en-US")}</strong></div>
      <div>
        <span><Flame /> Combo</span>
        <strong key={combo}>{combo} <small>{multiplier(combo)}×</small></strong>
      </div>
      <div>
        <span>Lives</span>
        <strong className={styles.hearts} aria-label={`${lives} lives left`}>
          {Array.from({ length: startingLives }, (_, i) =>
            <Heart key={i} aria-hidden fill={i < lives ? "currentColor" : "none"} opacity={i < lives ? 1 : 0.3} />)}
        </strong>
      </div>
    </div>
    <div className={styles.turn} role="status" data-result={feedback && (feedback.earned ? "win" : "miss")}>
      <div>
        <span>{boss && <Crown size={15} />}{title} #{number}
          {boss ? ` · +${bossSeconds}s` : ` · ${range.min}–${range.max}`}
        </span>
        <strong data-side={phase === "play" ? round.side : undefined}>{turnMessage(run)}</strong>
      </div>
      <div>
        <span>{detail}</span>
        <strong>{reward}</strong>
      </div>
    </div>
    <div key={number} className={styles.field}>
      <ChessBoard captureHistory={false} position={round.fen} lastMove={round.lastMove}
        boardOrientation={round.side} isDraggable={phase === "play"} showAccuracy={!!feedback}
        moveAccuracy={feedback ? feedback.earned ? "Best" : "Wrong" : undefined}
        onPieceDrop={(from, to, promotion) => {
          if (phase !== "play") return false;
          send({ type: "move", move: from + to + (promotion ?? "") });
          return true;
        }} />
    </div>
    <Progress run={run} number={number} />
    {intent && <ActionDialog icon={Flag} danger={!!intent.proceed}
      title={intent.proceed ? "Leave Puzzle Rush?" : "End this run?"}
      message={guest ? "The clock keeps running while you decide." : intent.proceed
        ? "Leaving ends this run and counts your current score."
        : "Your current score will be counted. The clock keeps running on live puzzles."}
      cancelLabel="Keep playing" action={intent.proceed ? "Leave run" : "End run"}
      onCancel={() => ask(null)}
      onConfirm={() => {
        if (intent.proceed) {
          leave();
          intent.proceed();
        } else send({ type: "end" });
      }} />}
  </div>;
}
