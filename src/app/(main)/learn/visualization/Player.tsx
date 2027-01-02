import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Lightbulb, RotateCcw, Timer } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import PuzzleAnalysisLink from "@/app/components/chess/PuzzleAnalysisLink";
import HoverPhrases from "@/app/components/HoverPhrases";
import { useToTReaction } from "@/app/components/useToTReaction";
import { visionMate, visionSquare, visionStudy, type VisionAnswer, type VisionDrill } from "@/lib/visualization";
import RecallBoard, { pieceLabel, pieceName } from "./RecallBoard";
import board from "@/app/components/learn/LessonBoard.module.css";
import learn from "../learn.module.css";
import s from "./Visualization.module.css";

type Phase = "Study" | "Track" | "Solve" | "Review";
type Props = {
  drill: VisionDrill; next?: string; home: string; save: (answer: VisionAnswer) => void;
  saving: boolean; failed: boolean;
};

function shuffle(targets: string[]) {
  const order = targets.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const index = Math.floor(Math.random() * (i + 1));
    [order[i], order[index]] = [order[index], order[i]];
  }
  return order;
}

function moveLabel(move: Move) {
  return (move.color === "w" ? "White" : "Black") + " · " + move.san;
}

function describe(move: Move) {
  if (move.isKingsideCastle()) return "Castle kingside. Move the king and the rook.";
  if (move.isQueensideCastle()) return "Castle queenside. Move the king and the rook.";
  const name = pieceLabel(move.color + move.piece);
  const capture = move.isEnPassant() ? ", capturing en passant" :
    move.captured ? ", taking the " + pieceName(move.captured) : "";
  const promotion = move.promotion ? ", promoting to a " + pieceName(move.promotion) : "";
  return name + " from " + move.from + " to " + move.to + capture + promotion + ".";
}

function wrongMate(fen: string, uci: string) {
  const game = new Chess(fen);
  try {
    const move = game.move(uci);
    if (!game.inCheck()) return move.san + " does not give check. Try again.";
    return move.san + " allows " + game.moves()[0] + ". Try another check.";
  } catch {
    return "That move is illegal in the final position. Try again.";
  }
}

export default function Player(props: Props) {
  const [attempt, restart] = useState(0);
  return <Round key={attempt} {...props} restart={() => restart(attempt + 1)}/>;
}

function Round({ drill, next, home, save, saving, failed, restart }: Props & { restart: () => void }) {
  const { fen, moves, targets } = useMemo(() => visionStudy(drill), [drill]);
  const squares = drill.kind === "squares";
  const coverage = squares ? drill.coverage : undefined;
  const mate = drill.kind === "mate";
  const [order] = useState(() => shuffle(targets));
  const [phase, setPhase] = useState<Phase>(squares ? "Solve" : "Study");
  const [seconds, setSeconds] = useState(0);
  const [ply, setPly] = useState(0);
  const [placed, setPlaced] = useState<string[]>([]);
  const [selected, select] = useState<Square>();
  const [finish, setFinish] = useState<Move>();
  const [mistakes, setMistakes] = useState(0);
  const [help, setHelp] = useState(0);
  const [hint, setHint] = useState<Square>();
  const [miss, setMiss] = useState<{ square: Square; message: string }>();
  const study = phase === "Study";
  const track = phase === "Track";
  const solve = phase === "Solve";
  const review = phase === "Review";
  const line = finish ? [...moves, finish] : moves;
  const last = line[ply - 1];
  const opening = moves[0] && moves[0].color !== drill.side[0] ? moves[0] : undefined;
  const remaining = order.filter(code => !placed.includes(code));
  const target = remaining[0];
  const side = drill.side === "white" ? "White" : "Black";
  const steps: Phase[] = squares ? ["Solve", "Review"] : moves.length
    ? ["Study", "Track", "Solve", "Review"] : ["Study", "Solve", "Review"];
  useToTReaction(miss ? "Wrong" : undefined, finish?.after, review);

  const hide = useCallback(() => {
    setSeconds(0);
    setPly(moves.length ? 1 : 0);
    setPhase(moves.length ? "Track" : "Solve");
  }, [moves.length]);

  useEffect(() => {
    if (!study || !seconds) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (seconds === 1) hide();
      else setSeconds(seconds - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [study, seconds, hide]);

  function lookAgain() {
    setHelp(help + 1);
    setMiss(undefined);
    setHint(undefined);
    select(undefined);
    setPly(0);
    setPhase("Study");
  }

  function complete(answers: string[], checkmate?: Move) {
    setFinish(checkmate);
    setPly(moves.length + (checkmate ? 1 : 0));
    setPhase("Review");
    save({ id: drill.id, answers });
  }

  function pick(square: Square) {
    if (!solve) return;
    setMiss(undefined);
    setHint(undefined);
    function wrong(message: string) {
      setMiss({ square, message });
      setMistakes(value => value + 1);
    }
    if (mate) {
      select(undefined);
      if (square === selected) return;
      if (!selected) return select(square);
      const uci = selected + square;
      const checkmate = visionMate(fen!, uci);
      if (!checkmate) return wrong(wrongMate(fen!, uci));
      complete([uci], checkmate);
      return;
    }
    if (placed.some(code => visionSquare(code) === square) ||
        coverage?.pieces.some(code => visionSquare(code) === square)) return;
    const code = squares ? square : target.slice(0, 2) + square;
    // Either of two identical pieces can be recalled first.
    if (squares && !coverage ? code !== target : !remaining.includes(code)) {
      return wrong("You chose " + square + ". Try another square.");
    }
    const answers = [...placed, code];
    setPlaced(answers);
    if (answers.length === order.length) complete(answers);
  }

  function showHint() {
    setHelp(help + 1);
    setMiss(undefined);
    if (!mate) return setHint(visionSquare(target));
    const move = new Chess(fen!).moves({ verbose: true }).find(move => move.san.endsWith("#"))!;
    if (selected !== move.from) select(undefined);
    setHint(selected === move.from ? move.to : move.from);
  }

  const title = !solve ? "" : mate ? selected ? "Move from " + selected + " to…" : "Find mate in one"
    : coverage?.rule === "safe" ? "Find every safe move"
    : coverage?.rule === "both" ? "Find the shared targets"
    : coverage ? "Mark every attack"
    : squares ? "Find " + target : "Place the " + pieceLabel(target);
  const instruction = mate ? "Select the starting square, then the destination. Select the same square to cancel."
    : coverage?.rule === "safe" ? "Mark every empty square the " + pieceLabel(coverage.pieces[0]) + " can reach in one move without being captured."
    : coverage?.rule === "both" ? "Select every empty square both pieces attack. You can mark them in any order."
    : coverage ? "Select every square the " + pieceLabel(coverage.pieces[0]) + " attacks. You can mark them in any order."
    : squares ? "Select the named square. Use the corners to orient yourself."
    : "Tap where the piece belongs." + (moves.length ? " Use the final position." : "");
  const solvedText = finish ? finish.san + " · Checkmate" : squares ? "All squares found" : "Position rebuilt";

  return <div className={board.workspace} data-strategy="true">
    <div className={board.board}>
      {!squares && (study || review) ?
        <ChessBoard position={last?.after ?? drill.fen} lastMove={last ?? null} boardOrientation={drill.side}
          isDraggable={false} captureHistory={false}/> :
        <RecallBoard side={drill.side} placed={coverage ? [...coverage.pieces, ...placed] : track ? [] : placed} labels={!squares || review}
          onPick={solve ? pick : undefined} miss={miss?.square} hint={hint} selected={selected}/>}
    </div>

    <section className={board.guide} aria-label="Visualization practice">
      <ol className={s.steps}>{steps.map((step, i) => <li key={step} aria-current={step === phase ? "step" : undefined}>
        {steps.indexOf(phase) > i ? <Check size={13}/> : i + 1} {step}
      </li>)}</ol>
      <div key={phase} className={board.status}>
        {!squares && (review || miss) && <PuzzleAnalysisLink newTab className={board.analysis} side={drill.side}
          position={opening ? { initialFen: drill.fen, fen: opening.after, lastMove: opening } : { fen: drill.fen }}/>}
        {study && <>
          <span className={s.label}><Eye size={16}/> {side}’s view</span>
          <h2>Remember the position</h2>
          <p>{moves.length ? "Hide the pieces, then follow " + moves.length + " moves in your head. " +
            (mate ? "Finish with checkmate." : "Rebuild the final position.") :
            "Remember all " + targets.length + " pieces. Hide them when you’re ready, then place each one from memory."}</p>
          <div className={s.timer} role="group" aria-label="Study time"><Timer size={15}/>
            {seconds ? <><span>{seconds}s left</span><button onClick={() => setSeconds(0)}>Cancel timer</button></> :
              <><span>Auto-hide</span>{[5, 10, 20].map(n =>
                <button key={n} onClick={() => setSeconds(n)}>{n}s</button>)}</>}
          </div>
        </>}
        {track && <>
          <span className={s.label}><EyeOff size={16}/> Move {ply} of {moves.length}</span>
          <h2>{moveLabel(last)}</h2><p>{describe(last)}</p>
          <div className={s.moves} role="group" aria-label="Moves so far">
            {moves.slice(0, ply).map((move, i) => <button key={i} aria-pressed={i === ply - 1}
              onClick={() => setPly(i + 1)}>{move.san}</button>)}
          </div>
        </>}
        {solve && <div aria-live="polite">
          <span className={s.label}><EyeOff size={16}/> {mate ? side + " to move" :
            side + "’s view · " + placed.length + "/" + order.length + (squares ? " found" : " placed")}</span>
          <h2>{title}</h2>
          <p>{miss ? <span className={s.wrong}>{miss.message}</span> : instruction}</p>
          {!mate && <div className={s.dots} aria-hidden>{order.map((item, i) =>
            <i key={item} data-done={i < placed.length}/>)}</div>}
        </div>}
        {review && <>
          <span className={s.success} role="status"><Check size={17}/> {solvedText}{saving && " · Saving…"}</span>
          <p><HoverPhrases text={drill.tip}/></p>
          <div className={s.score}>{!mistakes && !help ? "Solved unaided" :
            mistakes + (mistakes === 1 ? " miss" : " misses") + " · " + help + (help === 1 ? " assist" : " assists")}</div>
          {!!line.length && <div className={s.moves} role="group" aria-label="Replay moves">
            <button aria-pressed={!ply} onClick={() => setPly(0)}>Start</button>
            {line.map((move, i) => <button key={i} aria-pressed={i === ply - 1}
              aria-label={"Move " + (i + 1) + " · " + moveLabel(move)} onClick={() => setPly(i + 1)}>{move.san}</button>)}
          </div>}
        </>}
      </div>
      <div className={s.actions}>
        {study && <button className={learn.primary} onClick={hide}><EyeOff size={16}/> Hide pieces</button>}
        {track && <>
          <button onClick={lookAgain}><Eye size={15}/> Study</button>
          <button disabled={ply === 1} aria-label="Previous move" onClick={() => setPly(ply - 1)}><ChevronLeft size={16}/></button>
          {ply < moves.length ?
            <button className={learn.primary} onClick={() => setPly(ply + 1)}>Next move <ChevronRight size={16}/></button> :
            <button className={learn.primary} onClick={() => setPhase("Solve")}>Solve <ArrowRight size={16}/></button>}
        </>}
        {solve && <>
          {!squares && <button onClick={lookAgain}><Eye size={15}/> Look again</button>}
          <button disabled={!!hint} onClick={showHint}><Lightbulb size={15}/> Hint</button>
        </>}
        {review && <>
          <button disabled={saving || failed} onClick={restart}><RotateCcw size={15}/> Replay</button>
          {!saving && !failed && <Link href={next ?? home} className={learn.primary}>
            {next ? "Next drill" : "Finish course"} <ArrowRight size={16}/></Link>}
        </>}
      </div>
    </section>
  </div>;
}
