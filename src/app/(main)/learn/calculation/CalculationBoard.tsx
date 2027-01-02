import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Move } from "chess.js";
import { ArrowRight, Check, ChevronLeft, ChevronRight, GitBranch, Lightbulb, RotateCcw, Undo2 } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import PuzzleAnalysisLink from "@/app/components/chess/PuzzleAnalysisLink";
import HoverPhrases from "@/app/components/HoverPhrases";
import { calculationStudy, tryMove, type CalculationAnswer, type CalculationCard } from "@/lib/calculation";
import board from "@/app/components/learn/LessonBoard.module.css";
import learn from "../learn.module.css";
import s from "./Calculation.module.css";

type Study = ReturnType<typeof calculationStudy>;
type Prediction = { first: Move; reply: Move };
type Preview = { first: Move; reply?: Move };
type TreePoint = [row: number, ply: number];
type Props = {
  card: CalculationCard; next?: string; home: string; save: (answer: CalculationAnswer) => void;
  saving: boolean; failed: boolean;
};
const side = (fen: string) => fen.includes(" w ") ? "White" : "Black";
const phases = ["Compare", "Play", "Review"] as const;

function evaluation(score: string) {
  if (score.startsWith("M")) return "Mate in " + score.slice(1);
  return (Number(score) > 0 ? "+" : "") + (Number(score) / 100).toFixed(2);
}

function treeLines(study: Study, predictions: Prediction[]) {
  const lines = [];
  for (const { first, moves, score } of study.choices) {
    const main = moves === study.main;
    const prediction = predictions.find(item => item.first.lan === first.lan);
    lines.push({ label: main ? "Solution" : "Candidate", moves, score, matched: prediction?.reply.lan === moves[1].lan });
    if (main) lines.push({ label: "Other defence", moves: study.branch, matched: prediction?.reply.lan === study.branch[1].lan });
    if (prediction && prediction.reply.lan !== moves[1].lan && (!main || prediction.reply.lan !== study.branch[1].lan)) {
      lines.push({ label: "Your prediction", moves: [first, prediction.reply] });
    }
  }
  return lines;
}

function Tree({ lines, selected, show, color }: {
  lines: ReturnType<typeof treeLines>; selected: TreePoint; show: (point: TreePoint) => void; color: string;
}) {
  const [row, ply] = selected;
  return <div className={s.tree}>
    <div className={s.treeHeader}><strong><GitBranch size={15}/> Calculation tree</strong>
      <button onClick={() => show([row, -1])}>Start position</button>
    </div>
    {lines.map((line, i) => <div key={i} className={s.branch} data-child={!line.score}>
      <small>{line.label}{line.matched && " · Predicted"}{line.score && <b>{evaluation(line.score)}</b>}</small>
      <div>{line.moves.map((move, j) => <button key={j} aria-pressed={row === i && ply === j}
        aria-label={line.label + " · " + line.moves[0].san + " · " + move.san} onClick={() => show([i, j])}>
        {move.san}
      </button>)}</div>
    </div>)}
    <p>Stockfish 19 Lite · Depth 12 · Scores in pawns from {color}’s side. Each score evaluates the first move. Other replies can also be good.</p>
  </div>;
}

export default function CalculationBoard({ card, next, home, save, saving, failed }: Props) {
  const study = useMemo(() => calculationStudy(card), [card]);
  const { main, candidates } = study;
  const [phase, setPhase] = useState<typeof phases[number]>("Compare");
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [played, setPlayed] = useState<string[]>([]);
  const [wrong, setWrong] = useState<Move>();
  const [hint, setHint] = useState(0);
  const [notice, setNotice] = useState("");
  const [selected, show] = useState<TreePoint>([0, main.length - 1]);
  const comparing = phase === "Compare";
  const review = phase === "Review";
  const ply = played.length;
  const waiting = phase === "Play" && ply % 2 === 1;
  const target = comparing ? preview && candidates.find(c => c.first.lan === preview.first.lan)?.moves[1] : main[ply];
  const lines = treeLines(study, predictions);
  const [row, cursor] = selected;
  const current = lines[row].moves;
  const last = review ? current[cursor] : comparing ? preview?.reply ?? preview?.first : wrong ?? main[ply - 1];
  const fen = last?.after ?? card.fen;
  const color = side(card.fen);
  const canMove = !review && !waiting && !wrong && !preview?.reply;
  const alternative = wrong && !ply ? candidates.find(item => item.first.lan === wrong.lan) : undefined;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setPlayed(previous => [...previous, main[ply].lan]), 680);
    return () => window.clearTimeout(timer);
  }, [main, waiting, ply]);

  function explore(first?: Move) {
    setPreview(first && { first });
    setNotice("");
    setHint(0);
  }

  function keep(prediction: Prediction) {
    setPredictions([...predictions.filter(item => item.first.lan !== prediction.first.lan), prediction]);
    explore();
  }

  function play(uci: string) {
    if (!canMove) return false;
    const move = tryMove(fen, uci);
    if (!move) return false;
    setHint(0);
    if (comparing) {
      if (preview) setPreview({ first: preview.first, reply: move });
      else if (candidates.some(c => c.first.lan === uci)) explore(move);
      else {
        setNotice("Choose one of the three candidates below to explore its replies.");
        return false;
      }
      return true;
    }
    if (move.lan !== target?.lan) {
      setWrong(move);
      return true;
    }
    const line = [...played, move.lan];
    setPlayed(line);
    if (line.length === main.length) {
      setPhase("Review");
      show([0, main.length - 1]);
      save({ id: card.id, candidates: predictions.map(p => ({ move: p.first.lan, reply: p.reply.lan })), line });
    }
    return true;
  }

  function restart() {
    show([0, main.length - 1]);
    setPhase("Compare");
    setPredictions([]);
    setPlayed([]);
    setWrong(undefined);
    explore();
  }

  const hintButton = <button className={s.secondary} disabled={hint === 2} onClick={() => setHint(hint + 1)}>
    <Lightbulb size={15}/>{["Hint", "Show move", "Move shown"][hint]}
  </button>;

  function controls() {
    if (review) return <>
      <button className={s.secondary} aria-label="Previous move" disabled={cursor < 0} onClick={() => show([row, cursor - 1])}><ChevronLeft size={16}/></button>
      <button className={s.secondary} aria-label="Next move" disabled={cursor >= current.length - 1} onClick={() => show([row, cursor + 1])}><ChevronRight size={16}/></button>
      <button className={s.secondary} aria-label="Replay position" title="Replay position" disabled={saving || failed} onClick={restart}><RotateCcw size={15}/></button>
      {!saving && !failed && <Link className={learn.primary} href={next ?? home}>{next ? "Next position" : "Finish course"} <ArrowRight size={15}/></Link>}
    </>;
    if (comparing) {
      if (!preview) return <button className={learn.primary} disabled={predictions.length < 2}
        onClick={() => { setPhase("Play"); explore(); }}>Play line <ArrowRight size={15}/></button>;
      const { first, reply } = preview;
      return <>
        <button className={s.secondary} onClick={() => explore()}><Undo2 size={15}/> Back</button>
        {reply ? <>
          <button className={s.secondary} onClick={() => explore(first)}>Change</button>
          <button className={learn.primary} onClick={() => keep({ first, reply })}>Keep reply <Check size={15}/></button>
        </> : hintButton}
      </>;
    }
    if (wrong) return <button className={learn.primary} onClick={() => setWrong(undefined)}><RotateCcw size={15}/> Retry move</button>;
    if (waiting) return null;
    return <>
      {!ply && <button className={s.secondary} onClick={() => setPhase("Compare")}><Undo2 size={15}/> Candidates</button>}
      {hintButton}
    </>;
  }

  return <div className={board.workspace} data-strategy="true">
    <div className={board.board}>
      <ChessBoard position={fen} lastMove={last ?? null} captureHistory={false} boardOrientation={color === "White" ? "white" : "black"}
        isDraggable={canMove} onPieceDrop={(from, to, promotion) => play(from + to + (promotion ?? ""))}
        showAccuracy={!!wrong} moveAccuracy={wrong ? "Wrong" : undefined} solved={review}
        enableToT={!!wrong || review} highlightedSquares={hint && target ? [target.from] : undefined}
        highlightColor="var(--golden)" bestMove={hint === 2 ? target?.lan : undefined}/>
    </div>
    <section className={board.guide} aria-label="Calculation practice">
      <ol className={s.phases} aria-label="Calculation steps">{phases.map((label, i) =>
        <li key={label} aria-current={phase === label ? "step" : undefined}>
          {phases.indexOf(phase) > i ? <Check size={13}/> : i + 1} {label}
        </li>)}</ol>
      <div className={board.status} key={phase + (preview ? "-reply" : "")}>
        <div className={s.copy} aria-live="polite">
          {(review || wrong) && <PuzzleAnalysisLink position={card} className={board.analysis} newTab/>}
          {review ? <>
            <span className={s.solved}><Check size={16}/> Line solved{saving && " · Saving…"}</span>
            <p><HoverPhrases text={card.explanation}/></p>
          </> : comparing ? preview ? <>
            <h2>{preview.reply ? "Keep this reply?" : "How would " + side(preview.first.after) + " respond?"}</h2>
            <p>{preview.reply ? "You predicted " + preview.first.san + " " + preview.reply.san + "."
              : "After " + preview.first.san + ", play the opponent’s strongest reply on the board."}</p>
          </> : <>
            <span className={s.turn}>{color} to move · {predictions.length} {predictions.length === 1 ? "reply" : "replies"} saved</span>
            <h2>{card.prompt}</h2>
            <p>{notice || (predictions.length < 2 ? "Predict replies for at least two moves."
              : "Revise a reply or play your chosen line.")}</p>
          </> : wrong ? <>
            <span className={s.wrong}>{wrong.san} · Wrong move</span>
            <h2>Try a different move</h2>
            <p>{alternative ? "After " + wrong.san + ", consider " + alternative.moves[1].san + ". " : ""}
              {ply ? "This move leaves the solution line. Check the last reply for new threats and undefended pieces." : card.hint}</p>
          </> : <>
            <span className={s.turn}>{side(fen)} to move · {Math.ceil(ply / 2)}/{Math.ceil(main.length / 2)} moves played</span>
            <h2>{waiting ? "Opponent is replying…" : ply ? "Find the continuation" : "Play your chosen move"}</h2>
            <p>{hint && !ply ? card.hint : ply ? "Keep calculating until the combination is complete." : card.prompt}</p>
          </>}
        </div>
        {comparing && !preview && <div className={s.choices} role="group" aria-label="Candidate moves">
          {candidates.map(({ first }) => {
            const forecast = predictions.find(item => item.first.lan === first.lan);
            return <button key={first.lan} onClick={() => explore(first)} data-ready={!!forecast}>
              <strong>{first.san}</strong><ArrowRight size={14}/><span>{forecast?.reply.san ?? "Predict reply"}</span>
              {forecast ? <Check size={16}/> : <ChevronRight size={16}/>}
            </button>;
          })}
        </div>}
        {comparing && preview && <div className={s.line}>
          <strong>{preview.first.san}</strong><ArrowRight size={14}/><span>{preview.reply?.san ?? "?"}</span>
        </div>}
        {!comparing && !review && <div className={s.line}>
          {ply ? main.slice(0, ply).map((move, i) => <span key={i}>{move.san}</span>)
            : predictions.map(item => <span key={item.first.lan}>{item.first.san} {item.reply.san}</span>)}
        </div>}
        {review && <Tree lines={lines} selected={selected} show={show} color={color}/>}
      </div>
      <div className={s.controls}>{controls()}</div>
    </section>
  </div>;
}
