import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Clock3, Lightbulb, RotateCcw } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import PuzzleAnalysisLink from "@/app/components/chess/PuzzleAnalysisLink";
import { useToTReaction } from "@/app/components/useToTReaction";
import { advance, initialPosition, themeName, type TrainingPuzzle } from "@/lib/woodpecker";
import type { Playback } from "@/app/components/learn/usePlayback";
import { durationLabel } from "@/lib/learnTraining";
import board from "@/app/components/learn/LessonBoard.module.css";
import learn from "../learn.module.css";
import s from "./Training.module.css";

// Time spent reading feedback after a solve, watching replies or in a
// background tab does not count. Hints and retries keep the current clock.
export function useSolveClock(id: string, active: boolean) {
  const clock = useRef({ id, ms: 0, start: null as number | null });
  useEffect(() => {
    const value = clock.current;
    if (value.id !== id) { value.id = id; value.ms = 0; }
    function pause() {
      if (value.start !== null) value.ms += performance.now() - value.start;
      value.start = null;
    }
    function sync() {
      pause();
      if (active && !document.hidden) value.start = performance.now();
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      pause();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [id, active]);
  return useCallback(() => {
    const { ms, start } = clock.current;
    return Math.min(86_400_000, Math.round(ms + (start === null ? 0 : performance.now() - start)));
  }, []);
}

export function SolveClock({ elapsed, final }: { elapsed: () => number; final?: number }) {
  const [ms, update] = useState(0);
  useEffect(() => {
    if (final !== undefined) return;
    const timer = window.setInterval(() => update(Math.floor(elapsed() / 1000) * 1000), 250);
    return () => window.clearInterval(timer);
  }, [elapsed, final]);
  return <span className={s.clock} aria-label="Solve time"><Clock3 size={14}/>
    {final === undefined && !ms ? "0s" : durationLabel(final ?? ms)}</span>;
}

type Props = {
  puzzle: TrainingPuzzle;
  playback: Playback;
  onReply: () => void;
  onAssisted: (reason: "wrong" | "hint" | "reveal") => void;
  onSolved: () => void;
  extra: ReactNode;
  children: ReactNode;
};

export function PuzzleBoard({ puzzle, playback, onReply, onAssisted, onSolved, extra, children }: Props) {
  const [state, update] = useState(() => initialPosition(puzzle));
  const waiting = playback !== "ready";
  const before = playback === "opening" || playback === "reply";
  const { step, played, hint, wrong } = state;
  const solved = step === puzzle.solution.length;
  const expected = puzzle.solution[step];
  const white = puzzle.fen.includes(" w ");
  const marked = hint && expected ? [expected.slice(0, 2), expected.slice(2, 4)].slice(0, hint) : undefined;
  useToTReaction(wrong ? "Wrong" : undefined, solved ? state.fen : undefined, solved && "woodpecker");

  function play(turn: string) {
    if (waiting || solved || wrong) return false;
    let result;
    try { result = advance(puzzle, state, turn); }
    catch { return false; }
    update(result);
    if (turn === "hint") onAssisted(hint ? "reveal" : "hint");
    else if (result.wrong) onAssisted("wrong");
    else if (result.step === puzzle.solution.length) onSolved();
    else if (result.beforeOpponent) onReply();
    return true;
  }

  return <div className={board.workspace} data-strategy="true">
    <div className={board.board}>
      <ChessBoard position={before ? state.beforeOpponent ?? state.fen : wrong ? played!.after : state.fen}
        lastMove={marked || playback === "opening" ? null : before || wrong ? played : state.lastMove}
        boardOrientation={white ? "white" : "black"} captureHistory={false}
        isDraggable={!solved && !wrong && !waiting} solved={solved} showAccuracy={wrong} moveAccuracy={wrong ? "Wrong" : undefined}
        onPieceDrop={(from, to, promotion) => play(from + to + (promotion ?? ""))}
        highlightedSquares={marked} highlightColor="var(--golden)" bestMove={hint === 2 ? expected : undefined}/>
    </div>
    <section className={board.guide} aria-label="Puzzle instructions">
      <div className={board.status} aria-live="polite">
        {(wrong || solved) && <PuzzleAnalysisLink position={puzzle} className={board.analysis} newTab/>}
        {solved ? <>
          <span className={board.correct}><CheckCircle2 size={16}/> Puzzle solved</span>
          <h2>What changed?</h2>
          <p>{puzzle.themes.slice(0, 3).map(themeName).join(" · ")}</p>
        </> : wrong ? <>
          <span className={board.wrong}>{played?.san} · Wrong move</span>
          <h2>Try another move</h2>
          <p>Retry from the last correct position.</p>
        </> : <>
          <span className={board.turn}><i data-white={waiting ? !white : white}/>{(waiting ? !white : white) ? "White" : "Black"} to move</span>
          <h2>{waiting ? "Opponent is playing…" : step ? "Find the next move" : "Find the best move"}</h2>
          <p>Complete the full line. The puzzle counts as one position.</p>
        </>}
      </div>
      <div className={board.controls}>
        {solved ? children : wrong ? <button className={learn.primary} onClick={() => update({ ...state, wrong: false, played: null })}>
          <RotateCcw size={16}/> Retry move
        </button> : <button disabled={waiting || hint === 2} onClick={() => play("hint")}>
          <Lightbulb size={16}/>{["Hint", "Show move", "Move shown"][hint]}
        </button>}
      </div>
      {extra}
    </section>
  </div>;
}
