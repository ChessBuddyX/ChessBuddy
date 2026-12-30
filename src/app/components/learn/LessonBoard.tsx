"use client";

import { Chess, type Move } from "chess.js";
import { CheckCircle2, Lightbulb, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Exercise } from "@/lib/learn";
import ChessBoard, { type PromotionPiece } from "../chess/ChessBoard";
import s from "./LessonBoard.module.css";

interface LessonBoardProps {
  exercise: Exercise;
  concept: string;
  extra?: ReactNode;
  onSolved: (step: Exercise) => void;
  children: ReactNode;
}

export default function LessonBoard(props: LessonBoardProps) {
  return <Position key={props.exercise.id} {...props} />;
}

function Position({ exercise, concept, onSolved, children, extra }: LessonBoardProps) {
  const [answer, setAnswer] = useState<Move>();
  const [hint, setHint] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [reset, setReset] = useState(0);
  const white = exercise.fen.split(" ")[1] === "w";
  const shown = answer ? exercise.finalReply ?? answer : undefined;

  function play(from: string, to: string, promotion?: PromotionPiece) {
    if (answer) return false;
    let played: Move;
    try {
      played = new Chess(exercise.fen).move({ from, to, promotion });
    } catch {
      setFeedback("That move is illegal. Select the piece to check its available moves.");
      return false;
    }
    if (played.lan !== exercise.move) {
      setFeedback(played.san + " is legal. Follow the guided line here, or use the hint to see the intended move.");
      return false;
    }
    setAnswer(played);
    onSolved(exercise);
    return true;
  }

  function restart() {
    setAnswer(undefined);
    setFeedback("");
    setHint(0);
    setReset(value => value + 1);
  }

  return (
    <div className={s.workspace}>
      <div className={s.board}>
        <ChessBoard
          key={reset}
          position={shown?.after ?? exercise.fen}
          lastMove={shown ?? exercise.lastMove}
          boardOrientation={white ? "white" : "black"}
          captureHistory={false}
          enableToT solved={!!answer}
          isDraggable={!answer}
          onPieceDrop={play}
          hintSquares={!answer && hint ? { from: exercise.move.slice(0, 2) } : null}
          bestMove={!answer && hint === 2 ? exercise.move : undefined}
        />
      </div>
      <section className={s.guide} aria-label="Lesson instructions">
        <div className={s.status} aria-live="polite">
          {answer ? (
            <>
              <span className={s.correct}><CheckCircle2 size={18}/> Correct · {answer.san}</span>
              <h2>What changed?</h2>
              <p>{exercise.explanation}</p>
              {exercise.reply && <p className={s.hint}>{exercise.finalReply ? "Reply shown" : "Example reply"} · {exercise.reply}</p>}
            </>
          ) : (
            <>
              <span className={s.turn}><i data-white={white}/>{white ? "White" : "Black"} to move</span>
              <h2>{exercise.prompt}</h2>
              <p>{concept}</p>
              {feedback && <p className={s.feedback}>{feedback}</p>}
              {hint > 0 && <p className={s.hint}>{exercise.hint}</p>}
            </>
          )}
        </div>
        <div className={s.controls}>
          {answer ? children : (
            <button disabled={hint === 2} onClick={() => setHint(hint + 1)}>
              <Lightbulb size={17}/>{["Hint", "Show move", "Move shown"][hint]}
            </button>
          )}
          <button onClick={restart}><RotateCcw size={16}/>{answer ? "Try again" : "Reset"}</button>
        </div>
        {extra}
      </section>
    </div>
  );
}
