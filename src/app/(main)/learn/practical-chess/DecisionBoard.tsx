import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, CircleX, Lightbulb, RotateCcw, Timer } from "lucide-react";
import ChessBoard, { type PromotionPiece } from "@/app/components/chess/ChessBoard";
import PuzzleAnalysisLink from "@/app/components/chess/PuzzleAnalysisLink";
import HoverPhrases from "@/app/components/HoverPhrases";
import { useToTReaction } from "@/app/components/useToTReaction";
import { practicalSkills, practicalStudy, type PracticalDrill } from "@/lib/practical";
import { useSolveClock } from "../training/SessionBoard";
import { usePlayback } from "@/app/components/learn/usePlayback";
import board from "@/app/components/learn/LessonBoard.module.css";
import learn from "../learn.module.css";
import s from "./Practical.module.css";

export type Progress = { save: (answer: { id: string; move: string }) => void; saving: boolean; failed: boolean };
export type Result = { choice: "best" | "other" | "timeout"; ms: number };
type Props = Progress & {
  drill: PracticalDrill;
  next?: string;
  home: string;
  clock?: { seconds: number; last: boolean; advance: (result: Result) => void };
};

export default function DecisionBoard(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <Decision key={attempt} {...props} retry={() => setAttempt(attempt + 1)}/>;
}

function Decision({ drill, home, next, clock, retry, saving, failed, save }: Props & { retry: () => void }) {
  const { position, best, other } = useMemo(() => practicalStudy(drill), [drill]);
  const { playback } = usePlayback(!!position.lastMove);
  const waiting = playback !== "ready";
  const [reverse] = useState(() => Math.random() < 0.5);
  const [hint, setHint] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<Result>();
  const [branch, setBranch] = useState<"best" | "other">("best");
  const [ply, setPly] = useState(1);
  const active = !waiting && !result;
  const elapsed = useSolveClock(drill.id, active);
  const limit = (clock?.seconds ?? 0) * 1000;
  const [left, setLeft] = useState(limit / 1000);
  const expired = result?.choice === "timeout";
  const answered = result && !expired;
  const correct = result?.choice === "best";
  const line = branch === "best" ? best : other;
  const last = answered ? line.moves[ply - 1] : undefined;
  const played = answered ? (correct ? best : other).moves[0] : undefined;
  const skill = practicalSkills.find(item => item.kind === drill.kind)!;
  const white = drill.side === "white";
  const options = reverse ? [other, best] : [best, other];
  const opening = playback === "opening";
  const shown = opening ? drill.start : last?.after ?? position.fen;
  useToTReaction(answered && !correct ? "Wrong" : undefined, played?.after, correct);

  useEffect(() => {
    if (!active || !limit) return;
    const timer = window.setInterval(() => {
      const remaining = limit - elapsed();
      setLeft(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0) setResult(current => current ?? { choice: "timeout", ms: limit });
    }, 100);
    return () => window.clearInterval(timer);
  }, [active, limit, elapsed]);

  function choose(move: string) {
    if (!active) return false;
    const ms = elapsed();
    if (limit && ms >= limit) {
      setResult({ choice: "timeout", ms: limit });
      return false;
    }
    const choice = move === best.moves[0].lan ? "best" : move === other.moves[0].lan ? "other" : undefined;
    if (!choice) {
      setNotice("Compare the two listed moves. Other moves aren’t graded in this exercise.");
      return false;
    }
    setBranch(choice);
    setResult({ choice, ms });
    if (choice === "best") save({ id: drill.id, move });
    return true;
  }

  function play(from: string, to: string, promotion?: PromotionPiece) {
    try {
      return choose(new Chess(position.fen).move({ from, to, promotion }).lan);
    } catch {
      setNotice("That move is illegal. Try one of the two candidates.");
      return false;
    }
  }

  return <div className={board.workspace} data-strategy="true">
    <div className={board.board}>
      <ChessBoard position={shown} boardOrientation={drill.side} isDraggable={active}
        onPieceDrop={play} captureHistory={false} enableToT={false}
        lastMove={opening ? null : last ?? position.lastMove}
        showAccuracy={!!last && ply === 1} moveAccuracy={last && ply === 1 ? branch === "other" ? "Wrong" : "Great" : undefined}
        hintSquares={active && hint ? { from: best.moves[0].from } : null}/>
    </div>
    <section className={board.guide} aria-label="Practical decision">
      {clock && <div className={s.clock} data-low={!result && left <= 5}>
        <Timer size={17}/><span>{result ? (result.ms / 1000).toFixed(1) + "s used" : left + "s"}</span>
        <progress max={limit} value={result ? limit - result.ms : left * 1000} aria-label="Time remaining"/>
      </div>}
      <div className={board.status} key={result?.choice ?? playback}>
        {answered && <PuzzleAnalysisLink position={position} className={board.analysis} newTab/>}
        <div className={s.feedback} aria-live="polite">
          {waiting ? <span className={board.turn}>Opponent is playing…</span> :
            expired ? <><span className={board.wrong}><Timer size={16}/> Time’s up</span>
              <h2>Try this one again</h2><p>You can replay it without a clock from the round summary.</p></> :
            played ? <>
              <span className={correct ? board.correct : board.wrong}>
                {correct ? <CheckCircle2 size={17}/> : <CircleX size={17}/>}
                {correct ? "Correct" : "Wrong move"} · {played.san}
              </span>
              <h2>Why {best.moves[0].san} works</h2>
              <p><HoverPhrases text={drill.explanation}/></p>
            </> : <>
              <span className={board.turn}><i data-white={white}/>{white ? "White" : "Black"} to move</span>
              <h2>{skill.prompt}</h2>
              <p>Play one of these moves on the board or select it below.</p>
            </>}
        </div>
        {active && <>
          <div className={s.choices}>
            {options.map(({ moves: [move] }) => <button key={move.lan} onClick={() => choose(move.lan)}>
              <strong>{move.san}</strong><small>{move.from} → {move.to}</small>
            </button>)}
          </div>
          {notice && <p className={board.feedback} role="status">{notice}</p>}
          {hint && <p className={board.hint}>{skill.tip}</p>}
        </>}
        {answered && <div className={s.review}>
          <div className={s.choices} role="group" aria-label="Compare lines">
            {(["best", "other"] as const).map(key => {
              const option = key === "best" ? best : other;
              return <button key={key} aria-pressed={branch === key} onClick={() => { setBranch(key); setPly(1); }}>
                <strong>{option.moves[0].san}</strong><span>{option.score}</span>
              </button>;
            })}
          </div>
          <small>Stockfish 19 · Depth 15 · {white ? "White" : "Black"}’s perspective</small>
          <div className={s.line} role="group" aria-label="Replay moves">
            <button aria-pressed={ply === 0} onClick={() => setPly(0)}>Start</button>
            {line.moves.map((move, i) => <button key={i} aria-pressed={ply === i + 1}
              onClick={() => setPly(i + 1)}>{move.san}</button>)}
          </div>
          <div className={s.arrows}>
            <button aria-label="Previous move" disabled={!ply} onClick={() => setPly(ply - 1)}><ChevronLeft size={17}/></button>
            <small>{ply} / {line.moves.length}</small>
            <button aria-label="Next move" disabled={ply === line.moves.length} onClick={() => setPly(ply + 1)}><ChevronRight size={17}/></button>
          </div>
        </div>}
      </div>
      {(!clock || result) && <div className={board.controls}>
        {saving || failed ? <span role="status">{saving ? "Saving…" : "Retry saving to continue."}</span> :
          clock && result ? <button className={board.retry} onClick={() => clock.advance(result)}>
            {clock.last ? "Round summary" : "Next decision"}<ArrowRight size={16}/>
          </button> : !result ? <button disabled={waiting || hint} onClick={() => setHint(true)}>
            <Lightbulb size={16}/> Hint
          </button> : <>
            {correct && <Link className={learn.primary} href={next ?? home}>
              {next ? "Next decision" : "Finish course"}<ArrowRight size={16}/>
            </Link>}
            <button aria-label="Try again" className={correct ? undefined : board.retry} onClick={retry}>
              <RotateCcw size={16}/>{!correct && "Try again"}
            </button>
          </>}
      </div>}
    </section>
  </div>;
}
