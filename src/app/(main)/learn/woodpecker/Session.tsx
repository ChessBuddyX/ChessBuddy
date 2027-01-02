import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, CircleX, Lightbulb, Pause, Play, RotateCcw, Sparkles, Trophy } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import PuzzleAnalysisLink from "@/app/components/chess/PuzzleAnalysisLink";
import { CardDialog } from "@/app/components/puzzles/VillageCard";
import { useToTReaction } from "@/app/components/useToTReaction";
import { playerStorage } from "@/app/playerStorage";
import { opponentDelay } from "@/lib/tactics";
import {
  advance, cycleRecord, cycles, duration, initialPosition, replayTurns, themeName,
  type Solve, type TrainingPuzzle, type TrainingSet,
} from "@/lib/woodpecker";
import board from "@/app/components/learn/LessonBoard.module.css";
import page from "../learn.module.css";
import { useOpponentAccuracy, type OpponentAnalysis } from "./opponentAccuracy";
import s from "./Woodpecker.module.css";

interface Props {
  set: TrainingSet;
  analysis: OpponentAnalysis;
  offset: number;
  saving: boolean;
  failed: boolean;
  submit: (command: Solve) => void;
  exit: () => void;
  next: () => void;
}

type Phase = "opening" | "ready" | "reply" | "wrong";

// Only an unfinished puzzle needs a local draft. Completed puzzles sync as
// individual results so a learner can resume the set on another device.
function restore(key: string, offset: number, puzzle: TrainingPuzzle) {
  try {
    const raw = playerStorage.getItem(key);
    const draft = raw && JSON.parse(raw);
    if (draft?.offset === offset && Array.isArray(draft.turns) && Number.isFinite(draft.ms)) {
      const position = replayTurns(puzzle, draft.turns);
      if (position.step < puzzle.solution.length) {
        return { position, turns: draft.turns as string[], ms: draft.ms as number };
      }
    }
  } catch { /* Ignore a stale or unavailable draft. */ }
  return { position: initialPosition(puzzle), turns: [] as string[], ms: 0 };
}

function Clock({ elapsed }: { elapsed: () => number }) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setMs(Math.floor(elapsed() / 1000) * 1000), 250);
    return () => window.clearInterval(timer);
  }, [elapsed]);
  return <span>{duration(ms)}</span>;
}

function recordTime(ms: number) {
  if (ms < 1000) return ms + " ms";
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  return (minutes ? minutes + "m " : "") + (tenths % 600) / 10 + "s";
}

function RecordCelebration({ record, dismiss, results }: {
  record: NonNullable<ReturnType<typeof cycleRecord>>;
  dismiss: () => void;
  results: () => void;
}) {
  return <CardDialog title="New personal best!" onDismiss={dismiss}>
    <div className={s.record}>
      <div className={s.prize}>
        <Sparkles size={22}/><Trophy size={66} strokeWidth={1.6}/>
        <div className={s.buddy} data-tot-reward="woodpecker"/><Sparkles size={22}/>
      </div>
      <p>Cycle {record.cycle} complete</p>
      <dl>
        <div>
          <dt>Time</dt><dd>{recordTime(record.ms)}</dd>
          {record.fasterMs > 0 && <dd>{recordTime(record.fasterMs)} faster</dd>}
        </div>
        <div>
          <dt>Accuracy</dt><dd>{record.accuracy}%</dd>
          {record.accuracyGain > 0 && <dd title={record.accuracyGain + " percentage points higher"}>
            +{record.accuracyGain}% accuracy
          </dd>}
        </div>
      </dl>
      <p className={s.note}>{record.previousCycle
        ? "Compared with your previous best in cycle " + record.previousCycle + "."
        : "Your first cycle sets the record to beat."}</p>
      <button className={page.primary} onClick={results}>View cycle results <ArrowRight size={16}/></button>
    </div>
  </CardDialog>;
}

export default function Session({ set, offset, analysis, saving, failed, submit, exit, next }: Props) {
  const size = set.puzzles.length;
  const index = offset % size;
  const cycle = Math.floor(offset / size) + 1;
  const puzzle = set.puzzles[index];
  const key = "woodpecker.draft." + set.key;
  const [draft, update] = useState(() => restore(key, offset, puzzle));
  const [paused, pause] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const { position, turns } = draft;
  const [phase, setPhase] = useState<Phase>(() =>
    !turns.length && puzzle.initialFen && puzzle.lastMove && puzzle.initialFen !== puzzle.fen
      ? "opening" : "ready");
  const waiting = phase === "opening" || phase === "reply";
  const wrong = phase === "wrong";
  const expected = puzzle.solution[position.step];
  const solved = !expected && !waiting;
  const opponentGrade = useOpponentAccuracy(analysis, position, paused);
  const badge = wrong ? "Wrong" : phase === "ready" && !solved && !position.hint ? opponentGrade : undefined;
  useToTReaction(wrong && !paused ? "Wrong" : undefined, solved ? position.fen : undefined, solved && "woodpecker");
  const white = puzzle.fen.includes(" w ");
  const whiteToMove = waiting ? !white : white;
  const played = phase === "reply" || wrong ? position.played : null;
  const hintSquares = position.hint && expected
    ? [expected.slice(0, 2), expected.slice(2, 4)].slice(0, position.hint) : undefined;
  const prompt = position.hint === 1 ? "Move the highlighted piece"
    : position.hint === 2 ? "Play the highlighted move"
    : position.step ? "Find the next move" : "Find the best move";
  const last = index === size - 1;
  // Celebrate only after the last solve is saved, never when opening past results.
  const record = solved && last && !dismissed && set.results.length === offset + 1 ? cycleRecord(set) : null;
  const total = useRef(draft.ms);
  const started = useRef<number | null>(null);
  function elapsed() {
    return Math.round(total.current + (started.current === null ? 0 : performance.now() - started.current));
  }

  useEffect(() => {
    if (paused || (phase !== "opening" && phase !== "reply")) return;
    const timer = window.setTimeout(() => setPhase("ready"), opponentDelay[phase]);
    return () => window.clearTimeout(timer);
  }, [paused, phase]);

  useEffect(() => {
    if (!paused && !solved && !waiting) started.current = performance.now();
    const hide = () => { if (document.hidden) pause(true); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      total.current = elapsed();
      started.current = null;
      document.removeEventListener("visibilitychange", hide);
    };
  }, [paused, solved, waiting]);

  useEffect(() => {
    if (solved) {
      try { playerStorage.removeItem(key); } catch { /* Drafts are optional. */ }
      return;
    }
    function store() {
      try { playerStorage.setItem(key, JSON.stringify({ offset, turns, ms: elapsed() })); }
      catch { /* The session still works without storage. */ }
    }
    store();
    window.addEventListener("pagehide", store);
    return () => {
      window.removeEventListener("pagehide", store);
      store();
    };
  }, [key, offset, paused, solved, turns]);

  function play(turn: string) {
    if (paused || solved || waiting || (wrong && turn !== "hint")) return false;
    let result;
    try {
      result = advance(puzzle, position, turn);
    } catch {
      return false;
    }
    if (result.wrong) setPhase("wrong");
    else if (result.played && result.beforeOpponent) setPhase("reply");
    else setPhase("ready");
    const moves = [...turns, turn];
    const ms = elapsed();
    update({ position: result, turns: moves, ms });
    if (result.step === puzzle.solution.length) {
      submit({ action: "solve", key: set.key, offset, turns: moves, ms });
    }
    return true;
  }

  return <>
    {record && <RecordCelebration record={record} dismiss={() => setDismissed(true)} results={exit}/>}
    <button className={page.back} disabled={saving} onClick={exit}><ArrowLeft size={16}/>Cycle dashboard</button>
    <header className={s.heading}>
      <div><span className={page.eyebrow}>Cycle {cycle} of {cycles} · Puzzle {index + 1} of {size}</span>
        <h1>{set.name}</h1></div>
      <div className={s.row}>
        {solved ? <span>{duration(draft.ms)}</span> : <Clock elapsed={elapsed}/>}
        {!solved && <button className={s.secondary} onClick={() => pause(!paused)}>
          {paused ? <><Play size={15}/>Resume</> : <><Pause size={15}/>Pause</>}
        </button>}
      </div>
    </header>
    <div className={board.workspace}>
      <div className={board.board}>
        {paused && !solved ? <div className={s.paused}>Training paused</div> :
          <ChessBoard position={phase === "opening" ? puzzle.initialFen : played?.after ?? position.fen}
            lastMove={phase === "opening" || hintSquares ? null : played ?? position.lastMove}
            boardOrientation={white ? "white" : "black"} captureHistory={false}
            solved={solved}
            allowPremoves isDraggable={!solved && !wrong}
            onPieceDrop={(from, to, promotion) => play(from + to + (promotion ?? ""))}
            showAccuracy={!!badge} moveAccuracy={badge}
            highlightedSquares={hintSquares} highlightColor="var(--golden)"
            bestMove={position.hint === 2 ? expected : undefined}/>}
      </div>
      <div className={board.guide}>
        <progress max={size} value={index + Number(solved)} aria-label="Cycle progress"/>
        <section aria-live="polite" className={board.status}>
          {(solved || (wrong && !paused)) && <PuzzleAnalysisLink position={puzzle} className={board.analysis} newTab/>}
          {solved ? <>
            <span className={board.correct}><CheckCircle2 size={17}/>{position.hinted ? "Solved with help" : position.mistakes ? "Solved after retry" : "First try"}</span>
            <h2>{last ? cycle === cycles ? "Set complete" : "Cycle " + cycle + " complete" : "Puzzle solved"}</h2>
            <p>{puzzle.themes.slice(0, 3).map(themeName).join(" · ")} · {(draft.ms / 1000).toFixed(1)}s</p>
          </> : wrong && !paused ? <>
            <span className={board.turn}><CircleX size={17} color="#ef4444"/>{played?.san}</span>
            <h2>Wrong move</h2>
            <p>Retry from the same position or use a hint. This puzzle won’t count as a first-try solve.</p>
          </> : <>
            <span className={board.turn}><i data-white={whiteToMove}/>{whiteToMove ? "White" : "Black"} to move</span>
            <h2>{paused ? "Paused" : phase === "opening" ? "Opponent is playing…"
              : phase === "reply" ? "Opponent is responding…" : prompt}</h2>
            <p>{position.hinted || position.mistakes
              ? "Finish the line to keep going. This puzzle won’t count as a first-try solve."
              : "Solve the full line without a mistake or hint to earn a first-try solve."}</p>
          </>}
        </section>
        <div className={board.controls}>
          {solved ? <button className={page.primary} disabled={saving || failed} onClick={last ? exit : next}>
            {saving ? "Saving…" : failed ? "Retry saving above" : last ? "View cycle results" : "Next puzzle"}<ArrowRight size={16}/>
          </button> : <>
            {wrong && <button className={page.primary} disabled={paused} onClick={() => setPhase("ready")}>
              <RotateCcw size={16}/>Retry move
            </button>}
            <button disabled={paused || waiting || position.hint === 2} onClick={() => play("hint")}>
              <Lightbulb size={16}/>{["Hint", "Show move", "Move shown"][position.hint]}
            </button>
          </>}
        </div>
        <span className={s.note}>{puzzle.source === "mistake" ? "From your games"
          : puzzle.source === "practice" ? "Missed in Practice" : "Lichess puzzle"}
          {puzzle.rating ? " · " + puzzle.rating : ""} · Unrated training</span>
      </div>
    </div>
  </>;
}
