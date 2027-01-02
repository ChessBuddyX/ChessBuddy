import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleCheck, Compass, LockKeyhole, RotateCcw } from "lucide-react";
import { strategyTopics } from "@/app/components/learn/topics";
import { lessonProgress, type Lesson } from "@/lib/learn";
import { strategyCourses as curriculum } from "@/lib/strategy";
import { tierHelp } from "@/lib/strategy/course";
import { Diagram } from "./TechniqueCatalog";
import s from "./TechniqueCatalog.module.css";
import style from "./StrategyCatalog.module.css";

export const strategyCourses = strategyTopics.map(topic => ({
  ...topic,
  ...curriculum[topic.tab],
  href: "/learn?tab=" + topic.tab,
}));

export type StrategyCourse = typeof strategyCourses[number];

export function tierLink(course: StrategyCourse, index: number) {
  return course.href + "&tier=" + (index + 1);
}

export function strategyLink(course: StrategyCourse, lesson: Lesson) {
  return course.href + "&lesson=" + lesson.id;
}

type Props = { course: StrategyCourse; completed: string[]; index: number };

export function StrategyCatalog({ course, completed, index }: Props) {
  const { lessons, tiers } = course;
  const tier = tiers[index];
  const activeTier = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const link = activeTier.current;
    const rail = link?.parentElement;
    if (!link || !rail || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollLeft += link.getBoundingClientRect().left - rail.getBoundingClientRect().left
      - (rail.clientWidth - link.clientWidth) / 2;
  }, [tier]);
  const learned = lessons.filter(item => item.ids.every(id => completed.includes(id))).length;
  const mastered = tiers.filter(item => completed.includes(item.assessment.id)).length;
  const count = tier.prerequisites.filter(id => completed.includes(id)).length;
  const unlocked = count === tier.prerequisites.length;
  const passed = completed.includes(tier.assessment.id);

  return (
    <section className={s.catalog}>
      <Link className={s.back} href="/learn"><ArrowLeft size={16}/> Back to Learn</Link>
      <header>
        <h1>{course.label}</h1>
        <nav aria-label="Strategy courses">
          {strategyCourses.map(({ icon: Icon, href, label, short }) => (
            <Link key={href} href={href} aria-label={label} aria-current={course.href === href ? "page" : undefined}>
              <Icon size={16}/>{short}
            </Link>
          ))}
        </nav>
      </header>
      <p>{course.goal}</p>
      <div className={s.totals}>
        <span><BookOpen size={15}/>{learned}/{lessons.length} lessons</span>
        <span><Compass size={15}/>{mastered}/{tiers.length} plans</span>
      </div>
      <div className={style.tiers} role="navigation" aria-label="Difficulty">
        {tiers.map((item, i) => {
          const done = completed.includes(item.assessment.id);
          const solved = item.prerequisites.filter(id => completed.includes(id)).length;
          return (
            <Link key={item.name} ref={i === index ? activeTier : undefined}
              href={tierLink(course, i)} aria-current={i === index ? "page" : undefined}>
              {item.name} {done && <Check size={14} aria-label="Passed"/>}
              <progress value={solved} max={item.prerequisites.length} aria-label={item.name + " exercises"}/>
            </Link>
          );
        })}
      </div>
      <div className={style.intro}>
        <p>{tierHelp[index]}</p>
        <span>{count}/{tier.prerequisites.length} exercises</span>
      </div>
      <div className={s.list}>
        {tier.lessons.map((lesson, i) => {
          const progress = lessonProgress(lesson, completed);
          const done = progress === lesson.exercises.length;
          const action = done ? "Review" : progress ? "Resume" : "Start";
          const current = lesson.exercises[done ? 0 : progress];
          return (
            <article key={lesson.id}>
              <Diagram fen={current.fen}/>
              <div className={s.details}>
                <span className={s.label} data-done={done}>Lesson {index * 4 + i + 1} · {current.fen.includes(" w ") ? "White" : "Black"}</span>
                <h2>{lesson.title}</h2>
                <p>{progress}/{lesson.exercises.length} exercises</p>
                <div className={s.actions}>
                  <Link aria-label={action + " " + lesson.title} href={strategyLink(course, lesson)}>
                    {done ? <RotateCcw size={15}/> : <ArrowRight size={15}/>}{action}
                  </Link>
                  {done && <Check color="var(--green)" size={18} aria-label="Completed"/>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <section className={style.assessment}>
        <Compass size={30} aria-hidden/>
        <div>
          <h2>Find the Plan {passed && <CircleCheck size={18} aria-label="Passed"/>}</h2>
          <p>{unlocked ? "Choose a plan in a new position and play the move." : "Finish these four lessons to unlock the " + tier.name + " assessment."}</p>
        </div>
        {unlocked ? (
          <Link href={strategyLink(course, tier.assessment)}>{passed ? "Review plan" : "Find the Plan"}<ArrowRight size={15}/></Link>
        ) : <LockKeyhole size={18} aria-label="Locked"/>}
      </section>
    </section>
  );
}
