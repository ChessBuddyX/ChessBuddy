"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, CircleCheck, LockKeyhole,
} from "lucide-react";
import { useGuest } from "@/app/components/guest/GuestProvider";
import FlashcardHero from "@/app/components/learn/FlashcardHero";
import LessonBoard from "@/app/components/learn/LessonBoard";
import TechniqueNotes from "@/app/components/learn/TechniqueNotes";
import TryBoard from "@/app/components/learn/TryBoard";
import { techniques, type Technique } from "@/lib/techniques";
import { TechniqueCatalog, courseNames, drillLink } from "./TechniqueCatalog";
import { topics } from "@/app/components/learn/topics";
import { exercises, foundations, isUnlocked, lessonProgress, type Lesson } from "@/lib/learn";
import { useProgress } from "./useProgress";
import Woodpecker from "./woodpecker/Woodpecker";
import s from "./learn.module.css";

const lessonLink = (lesson: Lesson) => "/learn?lesson=" + lesson.id;

export default function Learn() {
  const { guest } = useGuest();
  const params = useSearchParams();
  if (params.get("tab") === "woodpecker") {
    return <div className={s.page}><Woodpecker key={String(guest)} guest={guest}/></div>;
  }
  return <Workspace guest={guest} key={String(guest)} />;
}

function Workspace({ guest }: { guest: boolean }) {
  const { completed, loadingFailed, retryLoad, saving, unsaved, save } = useProgress(guest);
  const params = useSearchParams();
  const lesson = foundations.find(item => item.id === params.get("lesson"));
  const topic = topics.find(item => item.tab === params.get("tab"));
  const group = topic?.tab === "endgames" || topic?.tab === "checkmates" ? topic.tab : undefined;
  const drill = techniques.find(item => item.group === group && item.id === params.get("drill"));
  const practice = params.get("mode") === "try";
  const { prompt } = useGuest();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [lesson, topic, drill, practice]);

  if (!completed) return (
    <div className={s.page} role="status">
      {loadingFailed ? (
        <div className={s.notice}>Couldn’t load your lessons. <button onClick={retryLoad}>Try again</button></div>
      ) : "Loading your lessons…"}
    </div>
  );

  const playable = drill ?? (lesson && isUnlocked(lesson, completed) ? lesson : undefined);
  const finished = foundations.filter(item => lessonProgress(item, completed) === item.exercises.length).length;
  const solved = exercises.filter(step => completed.includes(step.id)).length;

  return (
    <div className={s.page}>
      {unsaved && (
        <div role="alert" className={s.notice}>
          Progress hasn’t saved yet.
          <button disabled={saving} onClick={() => save(unsaved)}>Retry save</button>
        </div>
      )}
      {drill && practice ? (
        <div key={drill.id}>
          <DrillHeader drill={drill} practice/>
          <TryBoard drill={drill} save={save} saving={saving} failed={!!unsaved}/>
        </div>
      ) : playable ? (
        <LessonPlayer
          key={playable.id}
          lesson={playable}
          drill={drill}
          completed={completed}
          save={save}
          saving={saving}
          failed={!!unsaved}
        />
      ) : group ? (
        <TechniqueCatalog group={group} completed={completed}/>
      ) : (
        <>
          <header className={s.header}>
            <h1>Learn</h1>
            {guest ? (
              <button className={s.guest} onClick={() => prompt("progress")}>Guest session · Sign in to save</button>
            ) : (
              <span className={s.total}><CircleCheck size={17}/> Foundations · {solved} of {exercises.length} exercises</span>
            )}
          </header>
          {params.has("lesson") && (
            <p className={s.notice}>{lesson ? "Finish the earlier lessons to unlock this one." : "That lesson isn’t available."}</p>
          )}
          {topic && "href" in topic && (
            <section className={s.topic}>
              <Link href="/learn" className={s.back}><ArrowLeft size={15}/> Learn overview</Link>
              <h2><topic.icon size={23}/>{topic.label}</h2>
              <p>{topic.activity}</p>
              <Link href={topic.href} className={s.action}>{topic.action}<ArrowUpRight size={16}/></Link>
            </section>
          )}
          <div className={s.overview}>
            <FlashcardHero completed={completed}/>
            <section className={s.path}>
              <h2>Foundations <span>{finished}/{foundations.length} lessons</span></h2>
              <ol>
                {foundations.map((item, index) => {
                  const progress = lessonProgress(item, completed);
                  const done = progress === item.exercises.length;
                  const open = isUnlocked(item, completed);
                  return (
                    <li key={item.id}>
                      {open ? (
                        <Link href={lessonLink(item)} data-done={done}>
                          <span className={s.number}>{done ? <Check size={16} aria-label="Complete"/> : index + 1}</span>
                          {item.title}
                          <small>{done ? "Review" : progress ? "Resume" : "Start"}</small>
                          <ChevronRight size={15} aria-hidden/>
                        </Link>
                      ) : (
                        <div className={s.locked}>
                          <span className={s.number}>{index + 1}</span>
                          {item.title}
                          <LockKeyhole size={15} aria-label="Locked"/>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
          <Explore key={topic?.tab} active={topic?.tab}/>
        </>
      )}
    </div>
  );
}

function Explore({ active }: { active?: string }) {
  const [filter, setFilter] = useState("All");
  return (
    <section className={s.explore}>
      <div className={s.header}>
        <h2>Explore learning</h2>
        <div className={s.filters}>
          {["All", "Strategy", "Technique", "Training"].map(category => (
            <button key={category} aria-pressed={category === filter} onClick={() => setFilter(category)}>
              {category}
            </button>
          ))}
        </div>
      </div>
      <p>Learn a technique, play against Stockfish or choose a practice idea.</p>
      <div className={s.grid}>
        {topics.filter(item => filter === "All" || filter === item.category).map(({ tab, label, icon: Icon, goal }) => (
          <Link key={tab} href={"/learn?tab=" + tab} aria-current={tab === active ? "page" : undefined}>
            <span><i><Icon size={21}/></i>{label}<ArrowUpRight size={16}/></span>
            <p>{goal}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

function DrillHeader({ drill, practice = false }: { drill: Technique; practice?: boolean }) {
  return (
    <>
      <Link className={s.back} href={"/learn?tab=" + drill.group}><ArrowLeft size={16}/>{courseNames[drill.group]}</Link>
      <div className={s.lessonHeading}>
        <div>
          <span className={s.eyebrow}>{drill.level} · {drill.goal}</span>
          <h1>{drill.title}</h1>
        </div>
        <nav className={s.filters} aria-label="Practice mode">
          <Link href={drillLink(drill)} aria-current={!practice ? "page" : undefined}>Learn</Link>
          <Link href={drillLink(drill, true)} aria-current={practice ? "page" : undefined}>Try</Link>
        </nav>
      </div>
    </>
  );
}

interface PlayerProps {
  lesson: Lesson;
  drill?: Technique;
  completed: string[];
  saving: boolean;
  failed: boolean;
  save: (step: Lesson["exercises"][number]) => void;
}

function LessonPlayer({ lesson, drill, completed, saving, failed, save }: PlayerProps) {
  const index = foundations.indexOf(lesson);
  const next = foundations[index + 1];
  const steps = lesson.exercises;
  const progress = lessonProgress(lesson, completed);
  const [position, setPosition] = useState(() => progress === steps.length ? 0 : progress);
  const last = position === steps.length - 1;

  return (
    <>
      {drill ? <DrillHeader drill={drill}/> : (
        <Link className={s.back} href="/learn"><ArrowLeft size={16}/> Back to Learn</Link>
      )}
      <div className={drill ? s.guideLine : s.lessonHeading}>
        {drill ? <span>Guided line · Move {position + 1} of {steps.length}</span> : <div>
          <span className={s.eyebrow}>Foundations · Lesson {index + 1} of {foundations.length}</span>
          <h1>{lesson.title}</h1>
        </div>}
        <div className={s.counter}>
          {!drill && <span>Exercise {position + 1} of {steps.length}</span>}
          <div>{steps.map((step, i) => (
            <button
              key={step.id}
              aria-label={(drill ? "Move " : "Exercise ") + (i + 1)}
              aria-current={position === i ? "step" : undefined}
              disabled={i > progress}
              onClick={() => setPosition(i)}
            >
              {completed.includes(step.id) ? <Check size={15}/> : i + 1}
            </button>
          ))}</div>
        </div>
      </div>
      <LessonBoard exercise={steps[position]} concept={lesson.concept} onSolved={save}
        extra={drill && <TechniqueNotes drill={drill}/>}>
        {saving || failed ? (
          <span role="status">{saving ? "Saving…" : "Retry saving to continue."}</span>
        ) : last && drill ? (
          <Link href={drillLink(drill, true)} className={s.primary}>
            Try against Stockfish <ArrowRight size={17}/>
          </Link>
        ) : last ? (
          <Link href={next ? lessonLink(next) : "/learn"} className={s.primary}>
            {next ? "Next lesson" : "Finish course"}<ArrowRight size={17}/>
          </Link>
        ) : (
          <button className={s.primary} onClick={() => setPosition(position + 1)}>
            {drill ? "Next move" : "Next exercise"} <ArrowRight size={17}/>
          </button>
        )}
      </LessonBoard>
    </>
  );
}
