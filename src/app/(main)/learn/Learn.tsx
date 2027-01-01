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
import { TechniqueCatalog, courseNames, drillLink, trackLink } from "./TechniqueCatalog";
import { StrategyCatalog, strategyCourses, strategyLink, tierLink, type StrategyCourse } from "./StrategyCatalog";
import { topics } from "@/app/components/learn/topics";
import { exercises, foundations, isUnlocked, lessonProgress, type Lesson } from "@/lib/learn";
import { useProgress } from "./useProgress";
import Woodpecker from "./woodpecker/Woodpecker";
import PositionCoach from "./position-coach/PositionCoach";
import Training from "./training/Training";
import Calculation from "./calculation/Calculation";
import { calculationCards } from "@/lib/calculation";
import Visualization from "./visualization/Visualization";
import { visionDrills } from "@/lib/visualization";
import PracticalChess from "./practical-chess/PracticalChess";
import { practicalDrills } from "@/lib/practical";
import { sessionLength } from "@/lib/learnTraining";
import s from "./learn.module.css";

const lessonLink = (lesson: Lesson) => "/learn?lesson=" + lesson.id;

export default function Learn() {
  const { guest } = useGuest();
  const params = useSearchParams();
  if (params.get("tab") === "position-coach") return <PositionCoach key={String(guest)}/>;
  if (params.get("tab") === "woodpecker") {
    return <div className={s.page}><Woodpecker key={String(guest)} guest={guest}/></div>;
  }
  return <Workspace guest={guest} key={String(guest)} />;
}

function Workspace({ guest }: { guest: boolean }) {
  const { completed, loadingFailed, retryLoad, saving, unsaved, save } = useProgress(guest);
  const params = useSearchParams();
  const topic = topics.find(item => item.tab === params.get("tab"));
  const course = strategyCourses.find(item => item.tab === topic?.tab);
  const plan = course?.tiers.find(item => item.assessment.id === params.get("lesson"));
  const lesson = plan?.assessment ?? (course?.lessons ?? foundations).find(item => item.id === params.get("lesson"));
  const tier = lesson?.exercises[0].strategy?.tier ?? Number(params.get("tier")) - 1;
  const group = topic?.tab === "endgames" || topic?.tab === "checkmates" ? topic.tab : undefined;
  const drill = techniques.find(item => item.group === group && item.id === params.get("drill"));
  const practice = params.get("mode") === "try";
  const personal = topic?.tab === "personal-training";
  const focus = personal ? params.get("focus") : null;
  const progress = personal && !focus && params.get("view") === "progress";
  const calculation = topic?.tab === "calculation" ? calculationCards.find(item => item.id === params.get("drill")) : undefined;
  const vision = topic?.tab === "visualization" ? visionDrills.find(item => item.id === params.get("drill")) : undefined;
  const practical = topic?.tab === "practical-chess" ? practicalDrills.find(item => item.id === params.get("drill")) : undefined;
  const timed = topic?.tab === "practical-chess" && !practical && params.get("mode") === "clock";
  const { prompt } = useGuest();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [lesson, topic, drill, practice, tier, focus, progress, calculation, vision, practical, timed]);

  if (!completed) return (
    <div className={s.page} role="status">
      {loadingFailed ? (
        <div className={s.notice}>Couldn’t load your lessons. <button onClick={retryLoad}>Try again</button></div>
      ) : "Loading your lessons…"}
    </div>
  );

  if (topic?.tab === "calculation" || topic?.tab === "visualization" || topic?.tab === "practical-chess") {
    const progressProps = { completed, guest, save, saving, failed: !!unsaved };
    return (
      <div className={s.page} data-strategy-lesson={!!calculation || !!vision || !!practical || timed}>
        {unsaved && <div role="alert" className={s.notice}>Couldn’t save progress.
          <button disabled={saving} onClick={() => save(unsaved)}>Retry save</button></div>}
        {topic.tab === "calculation" && <Calculation key={calculation?.id ?? "catalog"}
          card={calculation} level={tier} {...progressProps}/>}
        {topic.tab === "visualization" && <Visualization key={vision?.id ?? "catalog"}
          drill={vision} skill={params.get("skill")} level={tier} {...progressProps}/>}
        {topic.tab === "practical-chess" && <PracticalChess key={practical?.id ?? (timed ? "clock-" + tier : "catalog")}
          drill={practical} skill={params.get("skill")} level={tier} timed={timed} {...progressProps}/>}
      </div>
    );
  }

  if (personal) return (
    <div className={s.page} data-strategy-lesson={!!focus}>
      {!focus && <Link className={s.back} href={progress ? "/learn?tab=personal-training&length=" + sessionLength(params.get("length")) : "/learn"}>
        <ArrowLeft size={15}/> {progress ? "Personal Training" : "Learn"}</Link>}
      <Training key={focus + "-" + params.get("length")} guest={guest} completed={completed} detail focus={focus}
        progress={progress} initialLength={sessionLength(params.get("length"))}/>
    </div>
  );

  const unlocked = course ? !plan || plan.prerequisites.every(id => completed.includes(id)) :
    lesson && isUnlocked(lesson, completed);
  const playable = drill ?? (unlocked ? lesson : undefined);
  const finished = foundations.filter(item => lessonProgress(item, completed) === item.exercises.length).length;
  const solved = exercises.filter(step => completed.includes(step.id)).length;

  return (
    <div className={s.page} data-strategy-lesson={(!!course && !!playable) || !!drill} data-technique={!!drill}>
      {unsaved && (
        <div role="alert" className={s.notice}>
          Progress hasn’t saved yet.
          <button disabled={saving} onClick={() => save(unsaved)}>Retry save</button>
        </div>
      )}
      {drill && practice ? (
        <div className={s.practice} key={drill.id}>
          <DrillHeader drill={drill} practice/>
          <TryBoard drill={drill} save={save} saving={saving} failed={!!unsaved}/>
        </div>
      ) : playable ? (
        <LessonPlayer
          key={playable.id}
          lesson={playable}
          course={course}
          drill={drill}
          completed={completed}
          save={save}
          saving={saving}
          failed={!!unsaved}
        />
      ) : group ? (
        <TechniqueCatalog group={group} completed={completed} track={params.get("track")}/>
      ) : course ? (
        <StrategyCatalog course={course} completed={completed} index={course.tiers[tier] ? tier : 0}/>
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
          {topic && "href" in topic && topic.href && (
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
          {!topic && <Training completed={completed} guest={guest}/>}
          <Explore key={topic?.tab} active={topic?.tab} completed={completed}/>
        </>
      )}
    </div>
  );
}

function Explore({ active, completed }: { active?: string; completed: string[] }) {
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
      <p>Explore strategy lessons, practise a technique against Stockfish or build a training set.</p>
      <div className={s.grid}>
        {topics.filter(item => filter === "All" || filter === item.category).map(({ tab, label, icon: Icon, goal }) => {
          const course = strategyCourses.find(item => item.tab === tab);
          const drills = tab === "calculation" ? calculationCards : tab === "visualization" ? visionDrills :
            tab === "practical-chess" ? practicalDrills : tab === "endgames" ? techniques.filter(t => t.group === tab) : undefined;
          const solved = drills?.filter(item => "exercises" in item ?
            lessonProgress(item, completed) === item.exercises.length : completed.includes(item.id)).length;
          return (
            <Link key={tab} href={"/learn?tab=" + tab} aria-current={tab === active ? "page" : undefined}>
              <span><i><Icon size={21}/></i>{label}<ArrowUpRight size={16}/></span>
              <p>{goal}</p>
              {drills && <small className={s.courseProgress}>
                <progress aria-label={label + " progress"} value={solved} max={drills.length}/>
                {solved}/{drills.length} {tab === "visualization" ? "drills" : tab === "endgames" ? "lessons" : "positions"}
              </small>}
              {course && <small className={s.courseProgress}>
                {course.tiers.map(tier => (
                  <progress key={tier.name} aria-label={tier.name}
                    value={tier.prerequisites.filter(id => completed.includes(id)).length} max={tier.prerequisites.length}/>
                ))}
                {course.lessons.filter(item => item.ids.every(id => completed.includes(id))).length}/{course.lessons.length} lessons
              </small>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function DrillHeader({ drill, practice = false }: { drill: Technique; practice?: boolean }) {
  return (
    <>
      <Link className={s.back} href={drill.group === "endgames" ? trackLink(drill.track) : "/learn?tab=checkmates"}>
        <ArrowLeft size={16}/>{courseNames[drill.group]}
      </Link>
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
  course?: StrategyCourse;
  drill?: Technique;
  completed: string[];
  saving: boolean;
  failed: boolean;
  save: (step: Lesson["exercises"][number]) => void;
}

function LessonPlayer({ lesson, course, drill, completed, saving, failed, save }: PlayerProps) {
  const steps = lesson.exercises;
  const progress = lessonProgress(lesson, completed);
  const [position, setPosition] = useState(() => progress === steps.length ? 0 : progress);
  const last = position === steps.length - 1;
  const step = steps[position];
  const tierIndex = step.strategy?.tier ?? 0;
  const tier = course?.tiers[tierIndex];
  const path: Lesson[] = tier?.lessons ?? foundations;
  const index = path.indexOf(lesson);
  const back = course ? tierLink(course, tierIndex) : "/learn";
  const backLink = <Link className={s.back} href={back}><ArrowLeft size={16}/> {course?.label ?? "Back to Learn"}</Link>;
  const unit = drill ? "Move" : "Exercise";
  const nextStep = steps[position + 1];
  const nextLabel = nextStep?.strategy?.stage === "Adapt" ? "Try the other reply" :
    nextStep?.strategy?.stage === "Test" ? "Test yourself" :
    course && step.reply ? "Continue after " + step.reply : drill ? "Next move" : "Next exercise";

  function finishLink() {
    if (course && tier) {
      if (step.assessment) {
        return course.tiers[tierIndex + 1]
          ? <Link href={tierLink(course, tierIndex + 1)} className={s.primary}>Next tier <ArrowRight size={17}/></Link>
          : <Link href={back} className={s.primary}>Back to course <ArrowRight size={17}/></Link>;
      }
      const next = path.slice(index + 1).concat(path.slice(0, index))
        .find(item => lessonProgress(item, completed) < item.exercises.length);
      return (
        <Link href={strategyLink(course, next ?? tier.assessment)} className={s.primary}>
          {next ? "Next lesson" : "Find the Plan"}<ArrowRight size={17}/>
        </Link>
      );
    }
    const next = foundations[index + 1];
    return (
      <Link href={next ? lessonLink(next) : back} className={s.primary}>
        {next ? "Next lesson" : "Finish course"}<ArrowRight size={17}/>
      </Link>
    );
  }

  return (
    <>
      {drill ? <DrillHeader drill={drill}/> : !course && backLink}
      <div className={drill ? s.guideLine : s.lessonHeading} data-strategy={!!course}>
        {drill ? <span>Guided line · Move {position + 1} of {steps.length}</span> : <div>
          <div className={course ? s.lessonMeta : undefined}>
            {course && backLink}
            <span className={s.eyebrow}>{tier ? tier.name : "Foundations"} · {step.assessment ? "Assessment" :
              "Lesson " + (tierIndex * 4 + index + 1) + " of " + (course?.lessons.length ?? path.length)}</span>
          </div>
          <h1>{lesson.title}</h1>
        </div>}
        {!step.assessment && <div className={s.counter}>
          {!drill && <span>{step.strategy?.stage ?? unit} · {position + 1} of {steps.length}</span>}
          <div>{steps.map((step, i) => (
            <button
              key={step.id}
              aria-label={unit + " " + (i + 1)}
              aria-current={position === i ? "step" : undefined}
              disabled={i > progress}
              onClick={() => setPosition(i)}
            >
              {completed.includes(step.id) ? <Check size={15}/> : i + 1}
            </button>
          ))}</div>
        </div>}
      </div>
      <LessonBoard exercise={step} concept={lesson.concept} playstyle={course?.playstyle} onSolved={save} technique={!!drill}
        extra={drill && <TechniqueNotes drill={drill}/>}>
        {saving || failed ? (
          <span role="status">{saving ? "Saving…" : "Retry saving to continue."}</span>
        ) : last && drill ? (
          <Link href={drillLink(drill, true)} className={s.primary}>
            Try against Stockfish <ArrowRight size={17}/>
          </Link>
        ) : last ? finishLink() : (
          <button className={s.primary} onClick={() => setPosition(position + 1)}>
            {nextLabel} <ArrowRight size={17}/>
          </button>
        )}
      </LessonBoard>
    </>
  );
}
