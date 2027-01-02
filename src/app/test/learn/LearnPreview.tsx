"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Clipboard, Clock3,
  Flame, Grid2X2, Lightbulb, Play, Target, Upload, X,
} from "lucide-react";
import { coachSection, courses } from "./sections";
import s from "./learn.module.css";

const tasks = [
  ["Daily strategy", "3 min", "Find the weakest square"],
  ["Woodpecker", "10 min", "18 puzzles · Cycle 3"],
  ["Rook endgames", "5 min", "The Philidor defense"],
  ["Review a mistake", "2 min", "A missed pawn break"],
];

const coach = [
  ["Paste FEN", Clipboard], ["Import PGN", Upload], ["Set up board", Grid2X2],
] as const;

function trainingUnit(tab: string) {
  if (tab === "woodpecker") return "Cycle";
  if (tab === "personal-training") return "Review";
  return "Lesson";
}

export default function LearnPreview() {
  const tab = useSearchParams().get("tab");
  const isCoach = tab === coachSection.tab;
  const selected = courses.find(course => course.tab === tab);
  const current = selected ?? courses.find(course => course.tab === "positional-chess")!;
  const title = isCoach ? coachSection.label : selected?.label;
  const unit = trainingUnit(current.tab);
  const [filter, setFilter] = useState("All");
  const [done, setDone] = useState([tasks[0][0]]);
  const [preview, setPreview] = useState(["", ""]);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab]);

  function show(title: string, detail: string) {
    setPreview([title, detail]);
    dialog.current?.showModal();
  }

  return (
    <main className={s.page}>
      <div className="mx-auto max-w-[1140px] px-5 py-7 sm:px-8 sm:py-10">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1 text-sm text-zinc-400">
              <Link href="/test" className="hover:text-white">Test lab</Link>
              <ChevronRight size={14}/>
              {title ? <Link href="/test/learn" className="hover:text-white">Learn</Link> : "Learn"}
            </div>
            <h1 className="mt-2 text-4xl font-bold tracking-tight">{title ?? "Learn"}</h1>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-orange-300/15 bg-orange-300/5 px-4 py-2 text-sm font-semibold text-orange-300">
            <Flame size={18} fill="currentColor"/> 12 day streak
          </span>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1.7fr_minmax(300px,1fr)]">
          <article className={s.hero}>
            <div className={s.art} aria-hidden="true">
              <Image src="/images/board-demo/wN.webp" width={300} height={300} alt="" unoptimized/>
            </div>
            <div className="relative">
              {isCoach ? (
                <>
                  <p className={s.label}><Lightbulb size={16}/> Sample position</p>
                  <h2 className={s.headline}>Creating a knight outpost</h2>
                  <button className={s.primary} onClick={() => show("White to move", "Challenge the defender of d5, then bring your knight to the outpost.")}>
                    <Play size={15} fill="currentColor"/> Preview a plan
                  </button>
                </>
              ) : (
                <>
                  <p className={s.label}><BookOpen size={16}/> Continue learning</p>
                  <h2 className={s.headline}>{current.next}</h2>
                  <p className="mt-3 text-sm text-violet-100/80">{current.label} · {unit} {current.count} of {current.total}</p>
                  <progress className="my-4 w-52 max-w-[65%]" value={current.count} max={current.total}/>
                  <button className={s.primary} onClick={() => show(current.next, current.tip)}>
                    <Play size={15} fill="currentColor"/> Resume {unit.toLowerCase()}
                  </button>
                </>
              )}
            </div>
          </article>

          <section className={s.panel}>
            <div className="flex items-center justify-between">
              <h2>Today’s training</h2>
              <span className="flex items-center gap-1 text-sm text-zinc-400"><Clock3 size={15}/> 20 min</span>
            </div>
            <p className="my-3 text-sm text-violet-300" aria-live="polite">{done.length} of {tasks.length} complete</p>
            {tasks.map(([title, time, detail]) => (
              <div className={s.task} key={title}>
                <button aria-label={title + " complete"} aria-pressed={done.includes(title)}
                  onClick={() => setDone(done.includes(title) ? done.filter(t => t !== title) : [...done, title])}>
                  {done.includes(title) && <Check size={14}/>}
                </button>
                <button onClick={() => show(title, detail)}>
                  <span>{title}</span><small>{time}</small><ChevronRight size={15}/>
                </button>
              </div>
            ))}
          </section>
        </div>

        <section className={s.coach}>
          <div className="flex items-center gap-4">
            <Lightbulb className="hidden shrink-0 text-amber-300 sm:block" size={32}/>
            <div>
              <p className={s.label}>Position coach</p>
              <h2 className="mt-1">What should I do in this position?</h2>
              <p className="mt-1 text-sm text-zinc-400">Find threats, improve your pieces and build a plan.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {coach.map(([title, Icon]) => (
              <button key={title} onClick={() => show(title, "Sample plan · White to move. Challenge the defender of d5, then bring your knight to the outpost.")}>
                <Icon size={15}/>{title}
              </button>
            ))}
          </div>
        </section>

        <div className="mt-9 mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">Explore learning</h2>
          <div className={s.tabs}>
            {["All", "Strategy", "Technique", "Personal"].map(tab =>
              <button key={tab} aria-pressed={filter === tab} onClick={() => setFilter(tab)}>{tab}</button>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.filter(c => filter === "All" || c.category === filter).map(({ tab, label, icon: Icon, color, count, total }) =>
            <Link key={tab} className={s.course} href={`/test/learn?tab=${tab}`}>
              <span className="flex items-center gap-3">
                <span className="rounded-xl p-2.5" style={{color, background: color + "18"}}><Icon size={23}/></span>
                <strong>{label}</strong><ArrowUpRight className="ml-auto text-zinc-500" size={17}/>
              </span>
              <span className="mt-5 mb-2 flex justify-between text-xs text-zinc-400">
                {count} of {total} {trainingUnit(tab).toLowerCase()}s
                <span>{Math.round(count / total * 100)}%</span>
              </span>
              <progress value={count} max={total} style={{color}}/>
            </Link>
          )}
        </div>
        <h2 className="mt-9 mb-4 text-2xl font-semibold tracking-tight">Recommended for you</h2>
        <button className={s.recommend} onClick={() => show("Active rook defense", "Practice keeping your rook active and checking the opposing king from a safe distance.")}>
          <Target className="shrink-0 text-violet-300"/>
          <span><strong>Active rook defense</strong><span className="mt-1 block text-sm text-zinc-400">You lost 3 drawable rook endgames this week.</span></span>
          <ArrowRight className="ml-auto shrink-0"/>
        </button>
        <footer className="mt-8 text-center text-xs text-zinc-500">Homepage preview · Sample data</footer>
      </div>
      <dialog ref={dialog} className={s.modal} aria-labelledby="preview-title">
        <button className="float-right p-1" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20}/></button>
        <p className={s.label}>Sample preview</p>
        <h2 id="preview-title" className="my-4 text-2xl font-bold">{preview[0]}</h2>
        <p className="text-zinc-300">{preview[1]}</p>
      </dialog>
    </main>
  );
}
