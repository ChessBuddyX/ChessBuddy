"use client";

import { Chess, type Move } from "chess.js";
import { CheckCircle2, Lightbulb, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Exercise } from "@/lib/learn";
import type { Playstyle } from "@/lib/strategy/course";
import { useTheme } from "@/app/useTheme";
import { chatBuddyName, useBuddy } from "../useBuddy";
import { useToTReaction } from "../useToTReaction";
import HoverPhrases from "../HoverPhrases";
import ChessBoard, { type PromotionPiece } from "../chess/ChessBoard";
import PuzzleAnalysisLink from "../chess/PuzzleAnalysisLink";
import LessonMoveReview, { useLessonReview } from "./LessonMoveReview";
import { usePlayback } from "./usePlayback";
import s from "./LessonBoard.module.css";

interface LessonBoardProps {
  exercise: Exercise;
  concept: string;
  playstyle?: Playstyle;
  extra?: ReactNode;
  onAssisted?: (reason: "wrong" | "hint" | "reveal") => void;
  fromGame?: boolean;
  opening?: boolean;
  technique?: boolean;
  waiting?: boolean;
  onSolved: (step: Exercise & { plan?: number }) => void;
  children: ReactNode;
}

export default function LessonBoard(props: LessonBoardProps) {
  return <Position key={props.exercise.id} {...props} />;
}

function Position({ exercise, concept, playstyle, onSolved, children, extra, onAssisted, fromGame, technique,
  opening: externalOpening, waiting: externalWaiting }: LessonBoardProps) {
  const { playback } = usePlayback(!!technique && !!exercise.initialFen);
  const opening = externalOpening || playback === "opening";
  const waiting = externalWaiting || playback !== "ready";
  const [answer, setAnswer] = useState<Move>();
  const [preview, setPreview] = useState<Move>();
  const [choice, setChoice] = useState<number>();
  // Keep answer IDs stable for saving, but vary their visual order on review.
  const [order] = useState(() => {
    const choices = exercise.assessment?.choices.map((_, index) => index) ?? [];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    return choices;
  });
  const [hint, setHint] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [reset, setReset] = useState(0);
  const white = exercise.fen.split(" ")[1] === "w";
  const wrong = answer && answer.lan !== exercise.move;
  const review = useLessonReview(wrong ? answer : undefined, exercise.move);
  const shown = answer ? preview ?? (wrong ? answer : exercise.finalReply ?? answer) : undefined;
  const { comparison, reply, assessment, strategy } = exercise;
  const choosing = !!assessment && choice !== assessment.correct;
  const independent = !!strategy && (strategy.stage === "Test" || strategy.tier === 6 || !!assessment);
  const resetLabel = answer ? "Try again" : "Reset";
  const { completed, preferences } = useTheme();
  const buddy = chatBuddyName(useBuddy(), completed, preferences);
  useToTReaction(wrong || (strategy && feedback && !answer) ? "Wrong" : undefined);

  function play(from: string, to: string, promotion?: PromotionPiece) {
    if (waiting || answer || choosing) return false;
    let played: Move;
    try {
      played = new Chess(exercise.fen).move({ from, to, promotion });
    } catch {
      setFeedback("That move is illegal. Select the piece to check its available moves.");
      return false;
    }
    setAnswer(played);
    if (played.lan === exercise.move) {
      onSolved(assessment ? { ...exercise, plan: choice } : exercise);
    } else onAssisted?.("wrong");
    return true;
  }

  function restart() {
    setAnswer(undefined);
    setPreview(undefined);
    if (!wrong) setChoice(undefined);
    setFeedback("");
    setHint(0);
    setReset(value => value + 1);
  }

  return (
    <div className={s.workspace} data-strategy={!!strategy || !!onAssisted || !!technique}>
      <div className={s.board}>
        <ChessBoard
          key={reset}
          position={opening && exercise.initialFen ? exercise.initialFen : shown?.after ?? exercise.fen}
          lastMove={opening ? null : shown ?? exercise.lastMove}
          boardOrientation={white ? "white" : "black"}
          captureHistory={false}
          enableToT={!wrong} solved={!!answer && !wrong}
          showAccuracy={wrong}
          moveAccuracy={preview ? review?.scores[preview.lan]?.grade ?? undefined : wrong ? "Wrong" : undefined}
          isDraggable={!waiting && !answer && !choosing}
          onPieceDrop={play}
          hintSquares={!answer && hint ? { from: exercise.move.slice(0, 2) } : null}
          bestMove={!answer && hint === 2 ? exercise.move : undefined}
        />
      </div>
      <section className={s.guide} aria-label="Lesson instructions">
        <div className={s.status} aria-live="polite">
          {answer && <PuzzleAnalysisLink position={exercise} className={s.analysis} newTab/>}
          {waiting ? (
            <>
              <span className={s.turn}><i data-white={!white}/>{white ? "Black" : "White"} to move</span>
              <h2>Opponent is playing…</h2>
            </>
          ) : wrong ? (
            <LessonMoveReview exercise={exercise} playstyle={playstyle} played={answer} buddy={buddy} fromGame={fromGame}
              review={review} preview={preview} onPreview={setPreview}/>
          ) : answer ? (
            <>
              <span className={s.correct}><CheckCircle2 size={18}/> Correct · {answer.san}</span>
              <h2>{assessment ? "Plan completed" : "What changed?"}</h2>
              {assessment && <strong className={s.buddy}>{buddy}</strong>}
              <p>{assessment ? exercise.explanation : <HoverPhrases text={exercise.explanation} />}</p>
              {reply && (comparison ? (
                <div className={s.comparison}>
                  <h3>Compare replies</h3>
                  <div role="group" aria-label="Preview on the board">
                    <button aria-pressed={!preview} onClick={() => setPreview(undefined)}>Your move</button>
                    {[reply, comparison.alternative].map(san => (
                      <button key={san} aria-pressed={preview?.san === san}
                        onClick={() => setPreview(new Chess(answer.after).move(san))}>
                        {san}
                      </button>
                    ))}
                  </div>
                  <p className={preview ? undefined : s.comparePrompt}>{preview
                    ? preview.san === reply ? comparison.replyNote : comparison.alternativeNote
                    : "Select a reply to see how it changes your plan."}</p>
                </div>
              ) : (
                <p className={s.hint}>{exercise.finalReply ? "Reply shown" : "Example reply"} · {reply}</p>
              ))}
            </>
          ) : (
            <>
              <span className={s.turn}><i data-white={white}/>{white ? "White" : "Black"} to move
                {strategy && !assessment && <small>{strategy.stage}</small>}
              </span>
              <h2>{assessment && !choosing ? assessment.choices[assessment.correct][0] : exercise.prompt}</h2>
              {choosing ? (
                <>
                  <p>{concept}</p>
                  <div className={s.choices} role="group" aria-label="Choose a plan">
                    {order.map(index => (
                      <button key={index} aria-pressed={index === choice} onClick={() => {
                        setChoice(index);
                        setFeedback(index === assessment.correct ? "" : assessment.choices[index][1]);
                      }}>{assessment.choices[index][0]}</button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  {(!strategy || (strategy.stage === "Study" && strategy.tier <= 2)) && <p>{concept}</p>}
                  {strategy?.context && <p>{strategy.context}</p>}
                  {strategy?.candidates && <p className={s.candidates}>{strategy.candidates.join("  ·  ")}</p>}
                </>
              )}
              {feedback && strategy && <strong className={s.buddy}>{buddy}</strong>}
              {feedback && <p className={s.feedback}>{feedback}</p>}
              {hint > 0 && <p className={s.hint}>{exercise.hint}</p>}
            </>
          )}
        </div>
        {!waiting && <div className={s.controls}>
          {answer ? !wrong && children : !choosing && !independent && (
            <button disabled={hint === 2} onClick={() => { onAssisted?.(hint ? "reveal" : "hint"); setHint(hint + 1); }}>
              <Lightbulb size={17}/>{["Hint", "Show move", "Move shown"][hint]}
            </button>
          )}
          {!choosing && <button className={wrong ? s.retry : undefined} onClick={restart}
            aria-label={resetLabel} title={resetLabel}>
            <RotateCcw size={16}/><span className={answer && !wrong ? s.retryLabel : undefined}>{resetLabel}</span>
          </button>}
        </div>}
        {extra}
      </section>
    </div>
  );
}
