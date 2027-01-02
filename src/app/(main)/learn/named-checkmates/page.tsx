"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Search, Shuffle, Swords } from "lucide-react";
import { Chess } from "chess.js";
import { useGuest } from "@/app/components/guest/GuestProvider";
import LessonBoard from "@/app/components/learn/LessonBoard";
import TechniqueNotes from "@/app/components/learn/TechniqueNotes";
import { nextPosition } from "@/app/components/learn/nextPosition";
import { namedMates, type NamedMate } from "@/lib/namedMates";
import { useProgress } from "../useProgress";
import { Diagram } from "../TechniqueCatalog";
import layout from "../learn.module.css";
import s from "../TechniqueCatalog.module.css";

const home = "/learn/named-checkmates";
const normalize = (text: string) => text.normalize("NFD").toLowerCase().replace(/[\p{M}'’\s-]/gu, "");
const link = (mate: NamedMate, mode: string) => home + "?pattern=" + mate.id + "&mode=" + mode;
const key = (mate: NamedMate, index: number) => "named-" + mate.id + "-" + index;

export default function NamedCheckmatesPage() {
  return <Suspense><Patterns/></Suspense>;
}

function Patterns() {
  const [search, setSearch] = useState("");
  const query = normalize(search);
  const matches = namedMates.map((item, i) => ({ item, number: i + 1, group: i < 20 ? "Common" : "Uncommon" }))
    .filter(({ item }) => normalize(item.name).includes(query));
  const params = useSearchParams();
  const mate = namedMates.find(item => item.id === params.get("pattern"));
  const practice = params.get("mode") === "try";
  const { guest } = useGuest();
  const { completed, save, saving, unsaved, loadingFailed, retryLoad } = useProgress(guest);
  if (!completed) return <div className={layout.page}>{loadingFailed
    ? <button onClick={retryLoad}>Retry loading progress</button> : "Loading checkmates…"}</div>;
  return (
    <div className={layout.page} data-strategy-lesson={!!mate} data-technique={!!mate}>
      {unsaved && <button className={layout.notice} disabled={saving} onClick={() => save(unsaved)}>Retry saving progress</button>}
      {mate ? <Player key={link(mate, params.get("mode") ?? "learn")} mate={mate} practice={practice}
        save={save} pending={saving || !!unsaved}/> : (
        <section className={s.catalog}>
          <Link className={s.back} href="/learn?tab=checkmates"><ArrowLeft size={16}/>Back to Checkmates</Link>
          <header>
            <h1>Named Checkmates</h1>
            <label className={s.patternSearch}>
              <Search size={17} aria-hidden/>
              <input type="search" aria-label="Search checkmates" placeholder="Search checkmates"
                value={search} onChange={event => setSearch(event.target.value)}/>
            </label>
          </header>
          {!matches.length && <p role="status">No matching checkmates.</p>}
          {["Common", "Uncommon"].map(group => {
            const results = matches.filter(match => match.group === group);
            return results.length > 0 && (
            <section key={group} className={s.patternGroup} data-group={group}>
              <h2>{group} Checkmates</h2>
              <div className={s.list}>
                {results.map(({ item, number }) => (
                  <article key={item.id}>
                    <Diagram fen={item.lesson[0]}/>
                    <div className={s.details}>
                      <span className={s.label}>{number} · {group}</span>
                      <h3>{item.name}</h3>
                      <p>{completed.includes(key(item, 0)) ? "Learned" : "Mate in one"} · {item.positions.filter((_, n) => completed.includes(key(item, n + 1))).length}/5 solved</p>
                      <div className={s.actions}>
                        <Link aria-label={"Learn " + item.name} href={link(item, "learn")}><BookOpen size={15}/>Learn</Link>
                        <Link aria-label={"Try " + item.name} href={link(item, "try")}><Swords size={15}/>Try</Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
            );
          })}
        </section>
      )}
    </div>
  );
}

function Player({ mate, practice, save, pending }: {
  mate: NamedMate; practice: boolean; save: ReturnType<typeof useProgress>["save"]; pending: boolean;
}) {
  const [index, setIndex] = useState<number | null>(practice ? null : 0);
  useEffect(() => {
    if (!practice) return;
    const frame = requestAnimationFrame(() => setIndex(nextPosition(mate) + 1));
    return () => cancelAnimationFrame(frame);
  }, [mate, practice]);
  if (index === null) return <p>Choosing a position…</p>;
  const [fen, move] = index ? mate.positions[index - 1] : mate.lesson;
  const answer = new Chess(fen).move(move);
  const exercise = {
    id: key(mate, index), fen, move,
    prompt: practice ? "Find mate in one" : "Play " + answer.san,
    hint: "Move from " + answer.from + " to " + answer.to + ".",
    explanation: answer.san + " leaves no legal reply. " + mate.plan,
  };
  return (
    <>
      <Link className={layout.back} href={home}><ArrowLeft size={16}/>Named Checkmates</Link>
      <div className={layout.lessonHeading}>
        <div>
          <span className={layout.eyebrow}>{practice ? "Position " + index + " of 5" : "Guided finish"}</span>
          <h1>{mate.name}</h1>
        </div>
        <nav className={layout.filters} aria-label="Practice mode">
          <Link href={link(mate, "learn")} aria-current={!practice ? "page" : undefined}>Learn</Link>
          <Link href={link(mate, "try")} aria-current={practice ? "page" : undefined}>Try</Link>
        </nav>
      </div>
      {practice && <button className={s.shufflePattern} disabled={pending} onClick={() => setIndex(nextPosition(mate) + 1)}>
        <Shuffle size={15}/>New position
      </button>}
      <LessonBoard technique exercise={exercise} concept={practice ? "Give check and cover every escape square." : mate.plan}
        onSolved={save} extra={<TechniqueNotes drill={{ ...mate, group: "checkmates" }}/>}>
        {practice ? <Link className={layout.primary} href={home}>All patterns</Link>
          : <Link className={layout.primary} href={link(mate, "try")}>Try this pattern</Link>}
      </LessonBoard>
    </>
  );
}
