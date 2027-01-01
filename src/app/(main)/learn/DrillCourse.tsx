import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, RotateCcw, Trophy, type LucideIcon } from "lucide-react";
import learn from "./learn.module.css";
import s from "./DrillCourse.module.css";

type Drill = { id: string; kind: string; title: string; level: number };
type CourseProps<T extends Drill> = {
  title: string;
  home: string;
  drills: readonly T[];
  skills: readonly { kind: T["kind"]; name: string; description: string }[];
  levels: readonly string[];
  icons: Record<T["kind"], LucideIcon>;
  level: number;
  drill?: T;
  skill: string | null;
  completed: string[];
  guest: boolean;
  sideLabel: (item: T) => string;
  detail: (item: T) => string;
  preview: (item: T) => ReactNode;
  player: (next: string | undefined, back: string) => ReactNode;
  actions?: (level: number) => ReactNode;
};

export default function DrillCourse<T extends Drill>({
  title, home, drills, skills, levels, icons, level, drill, skill, completed, guest,
  sideLabel, detail, preview, player, actions,
}: CourseProps<T>) {
  const skillLink = (kind: string) => home + "&skill=" + kind;
  const levelLink = (kind: string, level: number) => skillLink(kind) + "&tier=" + (level + 1);
  const link = (drill: T) => home + "&drill=" + drill.id;
  const done = new Set(completed);
  const solved = (item: T) => done.has(item.id);
  const remaining = drills.filter(item => !solved(item));
  const total = drills.length;
  const count = total - remaining.length;
  const current = skills.find(item => item.kind === (drill?.kind ?? skill)) ??
    skills.find(item => item.kind === remaining[0]?.kind) ?? skills[0];
  const skillDrills = drills.filter(item => item.kind === current.kind);
  const active = drill?.level ?? (levels[level] ? level : skillDrills.find(item => !solved(item))?.level ?? 0);
  const group = skillDrills.filter(item => item.level === active);

  if (drill) {
    const index = drills.indexOf(drill);
    const next = [...drills.slice(index + 1), ...drills.slice(0, index)].find(item => !solved(item));
    const back = levelLink(drill.kind, drill.level);
    return <>
      <div className={learn.lessonHeading} data-strategy="true">
        <div>
          <div className={learn.lessonMeta}>
            <Link className={learn.back} href={back}><ArrowLeft size={15}/> {title}</Link>
            <span className={learn.eyebrow}>{current.name} · {levels[active]} · {skillDrills.indexOf(drill) + 1}/{skillDrills.length}</span>
          </div>
          <h1>{drill.title}</h1>
        </div>
        <span className={s.count}>{solved(drill) && <Check size={15}/>} {count}/{total} solved</span>
      </div>
      {player(next && link(next), back)}
    </>;
  }

  const upcoming = group.find(item => !solved(item));
  const featured = upcoming ?? group[0];
  return <section className={s.catalog}>
    <Link className={learn.back} href="/learn"><ArrowLeft size={15}/> Learn</Link>
    <header>
      <div>
        <h1>{title}</h1>
        <p>{current.description}</p>
      </div>
      <span className={s.count}>{!remaining.length && <Trophy size={16}/>} {count}/{total} solved{guest && " · Guest session"}</span>
    </header>
    <nav className={s.skills} aria-label={title + " skills"}>
      {skills.map(item => {
        const Icon: LucideIcon = icons[item.kind];
        const cards = drills.filter(drill => drill.kind === item.kind);
        const n = cards.filter(solved).length;
        return <Link key={item.kind} href={skillLink(item.kind)} aria-current={current === item ? "page" : undefined}>
          <span><Icon size={17}/>{item.name}</span><small>{n}/{cards.length}</small>
          <progress aria-label={item.name} value={n} max={cards.length}/>
        </Link>;
      })}
    </nav>
    <nav className={s.levels} aria-label={current.name + " difficulty"}>
      {levels.map((name, i) => {
        const drills = skillDrills.filter(item => item.level === i);
        const solvedCount = drills.filter(solved).length;
        return <Link key={name} href={levelLink(current.kind, i)} aria-current={active === i ? "page" : undefined}>
          {name}<small>{solvedCount}/{drills.length}</small>
        </Link>;
      })}
    </nav>
    {actions?.(active)}
    <div className={s.layout}>
      <article className={s.feature}>
        <div className={s.meta}><span>{upcoming ? "Up next" : "Review level"}</span>
          <small>{sideLabel(featured)}</small></div>
        <div className={s.preview} aria-hidden>
          {preview(featured)}
        </div>
        <h2>{featured.title}</h2>
        <p>{detail(featured)}</p>
        <Link className={learn.primary} href={link(featured)}>
          {upcoming ? <>Start drill <ArrowRight size={16}/></> : <><RotateCcw size={16}/> Replay drill</>}
        </Link>
      </article>
      <section className={s.list}>
        <h2>{current.name} · {levels[active]}</h2>
        {group.map(item => <Link key={item.id} href={link(item)} data-done={solved(item)}>
          <span>{solved(item) ? <Check size={17} aria-label="Solved"/> : String(skillDrills.indexOf(item) + 1).padStart(2, "0")}</span>
          <div><strong>{item.title}</strong><small>{sideLabel(item)} · {detail(item)}</small></div>
          <ChevronRight size={16}/>
        </Link>)}
      </section>
    </div>
  </section>;
}
