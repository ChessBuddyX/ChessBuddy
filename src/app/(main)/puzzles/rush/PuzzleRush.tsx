"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Crown, Flame, LockKeyhole, Play, RotateCcw,
  Timer, Trophy, Zap,
} from "lucide-react";
import { useAccess } from "@/app/AccessSession";
import { buddyNames, type BuddyName } from "@/app/buddyChat";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { availableBuddy, useBuddy, useBuddyProgress } from "@/app/components/useBuddy";
import { useTheme } from "@/app/useTheme";
import {
  bossBonus, bossSeconds, durations, startRun, updateRun, type Action, type Duration, type Run,
} from "./game";
import RushBoard from "./RushBoard";
import RushBuddy from "./RushBuddy";
import RushDial from "./RushDial";
import { PuzzleHandoff } from "../PuzzleHandoff";
import { readRotation, rememberPuzzle } from "./rotation";
import { keepReview, parseBest, readBest, readReview, saveBest, summarize, type Summary } from "./records";
import styles from "./Rush.module.css";

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}

function subscribeReview(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener("rush-review-cleared", notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener("rush-review-cleared", notify);
  };
}

function Start({ minutes, select, start, bestKey, buddy, pending }: {
  minutes: Duration;
  select: (value: Duration) => void;
  start: () => void;
  bestKey?: string;
  buddy?: BuddyName;
  pending: boolean;
}) {
  const { guest, prompt } = useGuest();
  const { boardPending } = useTheme();
  const best = parseBest(useSyncExternalStore(subscribe, () => bestKey ? readBest(bestKey) : null, () => null));
  return <>
    <section className={styles.hero}>
      <RushDial />
      <div className={styles.intro}>
        <div className={styles.eyebrow}><Zap size={16} fill="currentColor" /> Timed tactics</div>
        <h1>Puzzle <em>Rush</em></h1>
        <p>Race the clock with five lives. Ratings start at <span className="whitespace-nowrap">400–599</span> and rise as you play.</p>
        {buddy && <RushBuddy name={buddy} />}
        <div className={styles.duration} role="group" aria-label="Run duration">
          <span aria-hidden style={{ transform: `translateX(${durations.indexOf(minutes) * 100}%)` }} />
          {durations.map(value => {
            const locked = guest && value !== 1;
            return <button key={value} aria-pressed={value === minutes}
              aria-haspopup={locked ? "dialog" : undefined}
              aria-label={locked ? `${value} min, sign in to unlock` : undefined}
              onClick={() => locked ? prompt("rush") : select(value)}>
              {locked && <LockKeyhole size={13} aria-hidden />}{value} min
            </button>;
          })}
        </div>
        <button className={styles.primary} disabled={boardPending || pending} onClick={start}>
          <Play size={18} fill="currentColor" /> {boardPending ? "Preparing board…" : "Start rush"}
        </button>
        {!guest && <div className={styles.best} role="status" aria-atomic="true">
          <Trophy size={16} aria-hidden /> Highest score<span className="sr-only"> for {minutes} min</span>
          <strong>{best.score.toLocaleString("en-US")} pts{best.solved !== undefined && ` · ${best.solved} solved`}</strong>
        </div>}
      </div>
    </section>
    <section className={styles.rules} aria-label="How to play">
      <article>
        <Flame aria-hidden />
        <div><h2>Build a combo</h2>
          <p>100 pts per solve. Get 1.5× at 3 in a row and 2× at 6. A miss costs a life and resets your combo.</p></div>
      </article>
      <article>
        <Crown aria-hidden />
        <div><h2>Beat the boss</h2>
          <p>Every 10th puzzle is rated 200–400 higher. Get +{bossSeconds}s, triple points and +{bossBonus} pts for back-to-back boss wins.</p></div>
      </article>
    </section>
  </>;
}

export function Results({ summary, player, replay, back }: {
  summary: Summary; player?: string; replay: () => void; back: () => void;
}) {
  const { minutes, reason, score, solved, attempted, bestCombo, bossWins, misses } = summary;
  return <section className={styles.results} aria-label="Rush results">
    <div className={styles.eyebrow}><Timer size={16} /> {minutes} min · Puzzle Rush</div>
    <h1 role="status">{reason}</h1>
    <div className={styles.total}>{score.toLocaleString("en-US")} <span>points</span></div>
    <dl>
      <div><dt>Solved</dt><dd>{solved}{attempted > 0 && ` / ${attempted}`}</dd></div>
      <div><dt>Best combo</dt><dd>{bestCombo}</dd></div>
      <div><dt>Boss wins</dt><dd>{bossWins}</dd></div>
    </dl>
    <div className={styles.resultActions}>
      <button className={styles.primary} onClick={replay}><RotateCcw size={17} /> Play again</button>
      <button className={styles.secondary} onClick={back}>{player ? "Change time" : "Back to Rush"} <ArrowRight size={17} /></button>
    </div>
    {misses.length > 0 && <div className={styles.misses}>
      <h2>Review mistakes</h2>
      {misses.map(({ fen, played, best, number }) => (
        <Link key={number} onNavigate={player ? () => keepReview(player, summary) : undefined} prefetch={false}
          aria-label={`Analyze puzzle ${number}. Played ${played}, best move ${best}`}
          href={{ pathname: "/analysis", query: { fen, side: fen.split(" ")[1] === "w" ? "white" : "black" } }}>
          <span>#{number}</span><s>{played}</s><strong>{best}</strong> Analyze <ArrowUpRight size={16} />
        </Link>
      ))}
    </div>}
  </section>;
}

export default function PuzzleRush() {
  const { guest } = useGuest();
  // Signing in from the guest dialog must discard the guest run and its results.
  return <RushSession key={guest ? "guest" : "signed-in"} guest={guest} />;
}

function RushSession({ guest }: { guest: boolean }) {
  const username = useAccess()?.username;
  const saved = useBuddy();
  const checkUnlock = !guest && saved === "The Eternal Pawn";
  const { completed, hasFullAccess, preferences, failed } = useBuddyProgress(checkUnlock);
  const equipped = availableBuddy(buddyNames.find(name => name === saved) ?? "ToT", completed, hasFullAccess, preferences);
  const buddy = buddyNames.find(name => name === equipped);
  const pending = (!guest && !username) || (checkUnlock && !hasFullAccess && completed === undefined && !failed);
  const [minutes, select] = useState<Duration>(guest ? 1 : 3);
  const [run, setRun] = useState<Run | null>(null);
  const account = guest ? undefined : username;
  const player = account && `player.${account}`;
  const bestKey = account && `chessbuddy.rush.${account}.${minutes}`;
  const rotationKey = account && `chessbuddy.rush.shown.${account}`;
  const restored = useSyncExternalStore(subscribeReview, () => player ? readReview(player) : null, () => null);
  const finished = useMemo(() => run?.phase === "over" ? summarize(run, minutes) : null, [run, minutes]);
  const summary = finished ?? restored;
  const reset = (duration: Duration, replay: boolean) => {
    if (restored && player) {
      keepReview(player, null);
      window.dispatchEvent(new Event("rush-review-cleared"));
    }
    const next = guest ? 1 : duration;
    select(next);
    window.scrollTo({ top: 0, behavior: "instant" });
    setRun(replay ? startRun(next, Date.now(), rotationKey ? readRotation(rotationKey) : undefined, buddy) : null);
  };
  const send = useCallback((action: Action) => {
    const now = Date.now();
    setRun(current => current && updateRun(current, action, now));
  }, []);

  // Count a puzzle as soon as it appears, even if the player restarts immediately.
  const puzzleId = run?.round.id;
  useEffect(() => {
    if (puzzleId && rotationKey) rememberPuzzle(rotationKey, puzzleId);
  }, [puzzleId, rotationKey]);

  useEffect(() => {
    if (finished && bestKey) saveBest(bestKey, finished);
  }, [finished, bestKey]);

  if (run && run.phase !== "over") return <RushBoard run={run} minutes={minutes} send={send} leave={() => {
    // A confirmed navigation can unmount Rush before the results effect runs.
    if (bestKey) saveBest(bestKey, summarize(run, minutes));
    setRun(null);
  }} />;
  const view = summary ? "results" : "rush";
  return <PuzzleHandoff key={view} view={view}>
    <div className={styles.lobby} data-rush-start={!summary || undefined}>
      {summary ? <Results summary={summary} player={player}
        replay={() => reset(summary.minutes, true)} back={() => reset(summary.minutes, false)} />
        : <Start minutes={minutes} select={select} start={() => reset(minutes, true)}
            bestKey={bestKey} buddy={buddy} pending={pending} />}
    </div>
  </PuzzleHandoff>;
}
