import { Chess, type Move } from "chess.js";
import { BookOpen, CircleX, Cpu, MessageCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Engine from "@/app/stockfish/engine";
import type { Exercise } from "@/lib/learn";
import type { Playstyle } from "@/lib/strategy/course";
import { useAskLearnQuestion } from "../useBuddy";
import { analyzeLessonMoves, type PlayedMoveAnalysis } from "./analyzePlayedMove";
import { compareLessonMoves, lessonHeading } from "./compareLessonMoves";
import s from "./LessonBoard.module.css";

const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

function replyNote(played: Move, result: PlayedMoveAnalysis) {
  const game = new Chess(played.after);
  if (!result.reply) {
    if (game.isCheckmate()) return "Your move delivers checkmate. The lesson is practising a specific pattern.";
    return game.isStalemate() ? "Your move ends the game in stalemate." : "Your move ends the game in a draw.";
  }
  if (result.best.uci === played.lan) return "Stockfish ranks your move first. This exercise is practising a different idea.";
  const reply = game.move(result.reply.uci);
  const side = reply.color === "w" ? "White" : "Black";
  const consequence = game.isCheckmate() ? " for checkmate" :
    reply.captured ? ", taking your " + names[reply.captured] + (game.inCheck() ? " with check" : "") :
    game.inCheck() ? " with check" : "";
  return side + " can answer " + played.san + " with " + reply.san + consequence + ".";
}

function engineNote(move: Move, line: string[]) {
  const board = new Chess(move.after);
  if (board.isCheckmate()) return "It delivers checkmate.";
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "It castles the king and brings the rook into play.";
  if (move.promotion) return "It promotes the pawn to a " + names[move.promotion] + ".";
  if (move.captured) return "It takes the " + names[move.captured] + " on " +
    (move.isEnPassant() ? move.to[0] + move.from[1] : move.to) + (board.inCheck() ? " with check." : ".");
  const targets = board.board().flat().filter(piece => piece && piece.color !== move.color &&
    piece.type !== "k" && piece.type !== "p" && board.attackers(piece.square, move.color).includes(move.to));
  const target = targets[0];
  if (target) return "It " + (board.inCheck() ? "checks the king and " : "") +
    "attacks the " + names[target.type] + " on " + target.square + ".";
  if (board.inCheck()) return "It gives check, forcing an immediate response.";
  const followUp = line.slice(1, 3).map(uci => board.move(uci).san);
  return followUp.length ? "One continuation is " + followUp.join(" ") + "." : "";
}

type LessonReview = {
  attempt: Move;
  scores: Partial<Record<string, PlayedMoveAnalysis | null>>;
  failed?: boolean;
};

export function useLessonReview(played: Move | undefined, solution: string) {
  const [review, setReview] = useState<LessonReview>();
  useEffect(() => {
    if (!played) return;
    const controller = new AbortController();
    let engine: Engine | undefined;
    let scores: LessonReview["scores"] = {};
    const unavailable = () => setReview({ attempt: played, scores, failed: true });
    const timeout = window.setTimeout(() => {
      controller.abort();
      engine?.terminate();
      unavailable();
    }, 15000);
    async function analyze(attempt: Move) {
      try {
        engine = new Engine();
        await analyzeLessonMoves(engine, attempt, solution, controller.signal, (uci, result) => {
          scores = { ...scores, [uci]: result };
          setReview({ attempt, scores });
        });
      } catch {
        if (!controller.signal.aborted) unavailable();
      } finally {
        window.clearTimeout(timeout);
        engine?.terminate();
        engine = undefined;
      }
    }
    void analyze(played);
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
      engine?.terminate();
      engine = undefined;
    };
  }, [played, solution]);

  return review?.attempt === played ? review : undefined;
}

type Props = {
  exercise: Exercise;
  fromGame?: boolean;
  buddy: string;
  playstyle?: Playstyle;
  played: Move;
  review?: LessonReview;
  preview?: Move;
  onPreview: (move?: Move) => void;
};

export default function LessonMoveReview({ exercise, buddy, playstyle, played, review, preview, onPreview, fromGame }: Props) {
  const askBuddy = useAskLearnQuestion();
  const result = review?.scores[played.lan];
  const selected = review?.scores[(preview ?? played).lan];
  const solution = useMemo(() => new Chess(exercise.fen).move(exercise.move), [exercise]);
  const best = useMemo(() => result && new Chess(exercise.fen).move(result.best.uci), [exercise, result]);
  const different = best && best.lan !== solution.lan && best.lan !== played.lan;
  const bestAlternative = played.lan !== solution.lan && (result?.grade === "Best" || best?.lan === played.lan);
  const question = "Why is " + solution.san + " better than " + played.san + "?";
  const mistake = played.san === exercise.mistake?.move ? exercise.mistake.feedback : undefined;
  const comparison = useMemo(() => playstyle &&
    compareLessonMoves(played, solution, playstyle, exercise.explanation),
  [played, solution, playstyle, exercise.explanation]);
  const otherMate = result?.mate && result.mate > 0 && solution.san.endsWith("#") && !played.san.endsWith("#");

  return (
    <>
      {preview ? (
        <span className={s.turn}>
          {preview.lan === solution.lan ? <><BookOpen size={18}/>Lesson</> : <><Cpu size={18}/>Stockfish</>}
          {" · " + preview.san}
        </span>
      ) : <span className={s.wrong}><CircleX size={18}/>{fromGame ? "Different from the review" : "Wrong for this lesson"} · {played.san}</span>}
      <div className={s.accuracy} role="status">
        {selected ? (
          <>
            <span>Move accuracy <strong>{selected.accuracy}%</strong></span>
            {selected.grade && <b>{selected.grade}</b>}
          </>
        ) : selected === null || review?.failed ? "Move accuracy unavailable" : "Checking accuracy with Stockfish…"}
      </div>
      {mistake && <p>{preview && <strong>Your {played.san} · </strong>}{mistake}</p>}
      {otherMate ? <p>Your move still leads to a forced mate. {solution.san} finishes the attack immediately.</p> :
        result && ((!mistake && !comparison) || best?.lan === played.lan) && <p>{replyNote(played, result)}</p>}
      <h2>{lessonHeading(solution, playstyle)}</h2>
      <p>{exercise.explanation}</p>
      {comparison && !(mistake && playstyle === "defence") && <p>{comparison}</p>}
      {bestAlternative && !fromGame && (
        <button type="button" data-ask-buddy="" className={s.askBuddy}
          onClick={() => askBuddy(question, { exerciseId: exercise.id, played: played.lan })}>
          <MessageCircle size={18} aria-hidden/>
          <span><small>Ask {buddy}</small>{question}</span>
        </button>
      )}
      {different && result && (
        <p className={s.hint}>Stockfish prefers <strong>{best.san}</strong>. {engineNote(best, result.best.pv)}</p>
      )}
      <div className={s.comparison}>
        <h3>Compare moves</h3>
        <div role="group" aria-label="Compare moves on the board">
          <button aria-pressed={!preview} onClick={() => onPreview()}>You · {played.san}</button>
          <button aria-pressed={preview?.lan === solution.lan} onClick={() => onPreview(solution)}>
            Lesson · {solution.san}
          </button>
          {different && (
            <button aria-pressed={preview?.lan === best.lan} onClick={() => onPreview(best)}>
              Stockfish · {best.san}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
