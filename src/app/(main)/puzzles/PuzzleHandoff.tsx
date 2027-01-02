"use client";

import { useState, type ReactNode } from "react";
import layout from "./Puzzles.module.css";
import s from "./PuzzleHandoff.module.css";

type View = "board" | "guest" | "village" | "rush" | "results";

function Board({ guest }: { guest: boolean }) {
  const controls = <div className={`${s.card} ${s.second} grid content-start gap-4 p-5`}>
    <div className="h-4 w-1/3" />
    <div className="h-7 w-2/3" />
    <div className="h-1.5" />
    <div className="h-12" />
    <div className="h-12" />
    <div className="mt-3 h-4 w-1/2" />
    <div className="h-20" />
  </div>;
  if (guest) return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
    <div className={`${s.card} ${s.checks} mx-auto aspect-square w-full max-w-[min(36rem,72dvh)]`} />
    {controls}
  </div>;
  return <div className={layout.boardGrid}>
    <div className={`${layout.board} ${s.card}`}>
      <div className={layout.boardSpace}>
        <div className="mx-auto grid gap-3">
          <div className="h-5 w-1/3" />
          <div className={`${s.checks} aspect-square`} />
          <div className="h-5 w-1/3" />
        </div>
      </div>
    </div>
    {controls}
  </div>;
}

function Village() {
  return <div className={`${s.card} flex min-h-96 flex-1 flex-col gap-3 p-3`}>
    <div className="flex justify-between gap-4">
      <div className="h-10 w-24" />
      <div className="h-10 w-20" />
      <div className="h-10 w-20" />
    </div>
    <div className="h-1.5" />
    <div className={s.map}>
      {[0, 1, 2].map(i => <div key={i} className={i === 1 ? "self-end" : "self-start"}>
        <div className="mx-auto aspect-square w-2/3" />
        <div className="mt-2 h-7" />
      </div>)}
    </div>
    <div className="h-4 w-2/3 max-w-xs" />
  </div>;
}

function Rush({ results }: { results: boolean }) {
  return <div className={s.rush}>
    <div className={`${s.card} relative grid gap-4 p-5 sm:p-8`}>
      <div className="h-3 w-28" />
      <div className="h-10 w-1/2 max-w-56" />
      <div className="h-4 w-3/5 max-w-72" />
      <div className="h-4 w-2/5 max-w-52" />
      {!results && <div className="absolute top-6 right-[6%] aspect-square w-1/4 max-w-44 rounded-full!" />}
      <div className="mt-2 h-11 sm:max-w-xs" />
      <div className="h-11 sm:max-w-xs" />
      <div className="h-4 w-2/5 max-w-56" />
    </div>
    {!results && <div className="grid gap-3 min-[49rem]:grid-cols-2">
      {[s.second, s.third].map((delay, index) => <div key={index} className={`${s.card} ${delay} grid gap-2 p-4`}>
        <div className="h-5 w-2/5" />
        <div className="h-3" />
        <div className="h-3 w-3/4" />
      </div>)}
    </div>}
  </div>;
}

export function PuzzleSkeleton({ view }: { view: View }) {
  const guest = view === "guest";
  const village = view === "village";
  return <div role="status" className={s.skeleton}>
    <span className="sr-only">{village ? "Loading Puzzle Village…" : view === "rush" || view === "results"
      ? "Loading Puzzle Rush…" : "Preparing the position…"}</span>
    {view === "rush" || view === "results" ? <Rush results={view === "results"} /> :
      <div className={guest ? "mx-auto max-w-5xl px-4 py-6 sm:p-8" : layout.page} data-village={village}>
        <div className={guest ? "space-y-5" : "mx-auto flex h-full w-full max-w-7xl flex-col gap-3"}>
          <div className={guest ? "h-8 w-44" : "h-6 w-36 shrink-0 lg:hidden"} />
          {village ? <Village /> : <Board guest={guest} />}
        </div>
      </div>}
  </div>;
}

// Start the handoff as soon as content is ready, even for a cached view.
export function PuzzleHandoff({ view, pending = false, children }: {
  view: View; pending?: boolean; children: ReactNode;
}) {
  const [revealed, setRevealed] = useState(false);
  if (pending && revealed) setRevealed(false);
  return <div className={s.stage}>
    {!revealed && <div className={pending ? undefined : s.leaving} aria-hidden={!pending}
      onAnimationEnd={event => {
        if (!pending && event.target === event.currentTarget) setRevealed(true);
      }}>
      <PuzzleSkeleton view={view} />
    </div>}
    <div hidden={pending} className={pending || revealed ? undefined : s.entering}>
      {children}
    </div>
  </div>;
}
