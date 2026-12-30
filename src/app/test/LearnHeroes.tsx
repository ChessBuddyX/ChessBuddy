import { useState } from "react";
import {
  ArrowRight, BookOpen, Check, Lightbulb,
  Play, RotateCcw, Trophy,
} from "lucide-react";
import { exercises, foundations, lessonProgress } from "@/lib/learn";
import FlashcardHero from "@/app/components/learn/FlashcardHero";
import s from "./LearnHeroes.module.css";

const samples = [
  ["Start", 0], ["In progress", 3], ["Complete", exercises.length],
] as const;

export default function LearnHeroes() {
  const [solved, setSolved] = useState(3);
  const done = exercises.slice(0, solved).map(step => step.id);
  const current = foundations.findIndex(lesson => lessonProgress(lesson, done) < lesson.exercises.length);
  const complete = current === -1;
  const title = complete ? "Foundations complete" : foundations[current].title;
  const status = complete ? "Course complete" : solved ? "Continue learning" : "Start learning";
  const detail = complete ? `All ${solved} exercises solved` : `Foundations · Lesson ${current + 1} of ${foundations.length}`;
  const action = complete ? "Review course" : lessonProgress(foundations[current], done) ? "Resume lesson" : "Start lesson";
  const percentage = Math.round(100 * solved / exercises.length);
  const advance = () => setSolved(complete ? 0 : solved + 1);
  const eyebrow = <span className={s.kicker}>{complete ? <Trophy/> : <BookOpen/>}{status}</span>;
  const cta = (
    <button className={s.cta} onClick={advance}>
      {complete ? <RotateCcw/> : <Play fill="currentColor"/>}{action}
    </button>
  );

  return (
    <section className={s.lab} id="learn-heroes" aria-labelledby="learn-hero-title">
      <div className={s.heading}>
        <div>
          <h2 id="learn-hero-title">Learn hero alternatives</h2>
          <p>Each lesson button advances the sample by one exercise. Your progress stays unchanged.</p>
        </div>
        <div className={s.states} role="group" aria-label="Sample progress">
          {samples.map(([label, count]) => (
            <button key={label} onClick={() => setSolved(count)}
              aria-pressed={count === 3 ? solved > 0 && !complete : solved === count}>{label}</button>
          ))}
        </div>
      </div>
      <div className={s.grid}>
        <div>
          <h3><b>B</b> Progress dial</h3>
          <article className={s.dial}>
            <div className={s.copy}>
              {eyebrow}
              <h4>{title}</h4>
              <p>{detail}</p>
              {cta}
            </div>
            <div className={s.ring} style={{ backgroundImage: `conic-gradient(var(--accent) ${percentage}%, var(--tint) 0)` }}>
              <div><strong>{percentage}%</strong><small>{solved} / {exercises.length} solved</small></div>
            </div>
          </article>
        </div>
        <div>
          <h3><b>E</b> Exercise tiles</h3>
          <article className={s.tiles}>
            <div className={s.copy}>
              {eyebrow}
              <h4>{title}</h4>
              <p>{detail}</p>
              {cta}
            </div>
            <div className={s.tray}>
              <strong>{solved} / {exercises.length} solved</strong>
              <ol>
                {exercises.map((step, index) => (
                  <li key={step.id} data-solved={index < solved} aria-current={index === solved ? "step" : undefined}
                    aria-label={`Exercise ${index + 1}${index < solved ? ", solved" : ""}`}>
                    {index < solved ? <Check strokeWidth={3}/> : index + 1}
                  </li>
                ))}
              </ol>
            </div>
          </article>
        </div>
        <div>
          <h3><b>F</b> Lesson focus</h3>
          <article className={s.focus}>
            <div className={s.row}>{eyebrow}<strong>{percentage}%</strong></div>
            <progress value={solved} max={exercises.length} aria-label="Foundations exercises"/>
            <h4>{title}</h4>
            <p><Lightbulb/>{complete ? "Review the course to revisit any of the eight exercises." : exercises[solved].prompt}</p>
            <div className={s.row}>
              <small>{detail}</small>
              <button className={s.cta} onClick={advance}>{action}<ArrowRight/></button>
            </div>
          </article>
        </div>
        <div>
          <h3><b>G</b> Flashcards</h3>
          <FlashcardHero completed={done} onPreviewAdvance={advance}/>
        </div>
      </div>
    </section>
  );
}
