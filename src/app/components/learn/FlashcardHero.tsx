import Link from "next/link";
import {
  BookOpen, ChessKing, ChessKnight, ChessPawn, Crosshair, Play, RotateCcw, Trophy,
} from "lucide-react";
import { exercises, foundations, lessonProgress } from "@/lib/learn";
import s from "./FlashcardHero.module.css";

const symbols: Record<string, typeof ChessPawn> = {
  coordinates: ChessPawn,
  knights: ChessKnight,
  captures: Crosshair,
  castling: ChessKing,
};

interface FlashcardHeroProps {
  completed: readonly string[];
  onPreviewAdvance?: () => void;
}

export default function FlashcardHero({ completed, onPreviewAdvance }: FlashcardHeroProps) {
  const solved = exercises.filter(step => completed.includes(step.id)).length;
  const index = foundations.findIndex(lesson => lessonProgress(lesson, completed) < lesson.exercises.length);
  const complete = index === -1;
  const lesson = complete ? foundations[0] : foundations[index];
  const Icon = complete ? Trophy : symbols[lesson.id] ?? BookOpen;
  const Heading = onPreviewAdvance ? "h4" : "h2";
  const action = (
    <>
      {complete ? <RotateCcw size={17}/> : <Play size={17} fill="currentColor"/>}
      {complete ? "Review course" : lessonProgress(lesson, completed) ? "Resume lesson" : "Start lesson"}
    </>
  );

  return (
    <article className={s.hero}>
      <div className={s.copy}>
        <span className={s.kicker}>
          {complete ? <Trophy size={17}/> : <BookOpen size={17}/>}
          {complete ? "Course complete" : solved ? "Continue learning" : "Start learning"}
        </span>
        <Heading className={s.title}>{complete ? "Foundations complete" : lesson.title}</Heading>
        <p>Foundations · {solved} of {exercises.length} solved</p>
        {onPreviewAdvance ? (
          <button type="button" className={s.cta} onClick={onPreviewAdvance}>{action}</button>
        ) : (
          <Link className={s.cta} href={"/learn?lesson=" + lesson.id}>{action}</Link>
        )}
      </div>
      <div className={s.stack}>
        <div>
          <span>{complete ? "Complete" : "Lesson " + String(index + 1).padStart(2, "0")}</span>
          <Icon data-art="" aria-hidden strokeWidth={1.5}/>
          <span role="progressbar" aria-label="Foundations exercises" aria-valuenow={solved}
            aria-valuemax={exercises.length}>{Math.round(100 * solved / exercises.length)}%</span>
        </div>
      </div>
    </article>
  );
}
