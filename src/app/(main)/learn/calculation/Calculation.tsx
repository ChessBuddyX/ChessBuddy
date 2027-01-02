import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, GitBranch, ListChecks, Play, RotateCcw, Swords, Trophy } from "lucide-react";
import { calculationCards, calculationLevels, type CalculationAnswer, type CalculationCard } from "@/lib/calculation";
import { Diagram } from "../TechniqueCatalog";
import CalculationBoard from "./CalculationBoard";
import learn from "../learn.module.css";
import s from "./Calculation.module.css";

const home = "/learn?tab=calculation";
const link = (card: CalculationCard) => home + "&drill=" + card.id;
const levelLink = (level: number) => home + "&tier=" + (level + 1);
const descriptions = [
  "Spot the target behind a check, a capture or a threat.",
  "Plan the follow-up before you start a sequence of exchanges.",
  "Look for the move in between two seemingly automatic recaptures.",
  "Calculate to a stable position, including counterchecks and pawn races.",
];

type Props = {
  card?: CalculationCard; level: number; completed: string[]; guest: boolean;
  save: (answer: CalculationAnswer) => void; saving: boolean; failed: boolean;
};

export default function Calculation({ card, level, completed, guest, save, saving, failed }: Props) {
  const solved = (item: CalculationCard) => completed.includes(item.id);
  const unfinished = calculationCards.filter(item => !solved(item));
  const total = calculationCards.length;
  const count = total - unfinished.length;
  if (card) {
    const index = calculationCards.indexOf(card);
    const next = [...calculationCards.slice(index + 1), ...calculationCards.slice(0, index)].find(item => !solved(item));
    return <>
      <div className={learn.lessonHeading} data-strategy="true">
        <div>
          <div className={learn.lessonMeta}>
            <Link className={learn.back} href={levelLink(card.level)}><ArrowLeft size={15}/> Calculation</Link>
            <span className={learn.eyebrow}>{calculationLevels[card.level]} · {index + 1} of {total}</span>
          </div>
          <h1>{card.title}</h1>
        </div>
        <div className={s.count}>{solved(card) && <Check size={15}/>} {count}/{total} solved</div>
      </div>
      <CalculationBoard card={card} next={next ? link(next) : undefined} home={levelLink(card.level)}
        save={save} saving={saving} failed={failed}/>
    </>;
  }

  const active = calculationLevels[level] ? level : unfinished[0]?.level ?? 0;
  const cards = calculationCards.filter(item => item.level === active);
  const upcoming = cards.find(item => !solved(item));
  const featured = upcoming ?? cards[0];
  return <section className={s.catalog}>
    <Link href="/learn" className={learn.back}><ArrowLeft size={15}/> Learn</Link>
    <header>
      <div><h1>Calculation</h1><p>Compare candidate moves and predict your opponent’s reply before committing to a line.</p></div>
      <div className={s.count}>{count === total ? <Trophy size={17}/> : <ListChecks size={17}/>}
        {count}/{total} solved{guest && " · Guest session"}</div>
    </header>
    <nav className={s.levels} aria-label="Calculation difficulty">
      {calculationLevels.map((label, i) => {
        const group = calculationCards.filter(item => item.level === i);
        const done = group.filter(solved).length;
        return <Link key={label} href={levelLink(i)} aria-current={i === active ? "page" : undefined}>
          <strong>{label}</strong><small>{done}/{group.length}</small>
          <progress aria-label={label + " calculation"} value={done} max={group.length}/>
        </Link>;
      })}
    </nav>
    <div className={s.layout}>
      <article className={s.feature}>
        <div className={s.featureTitle}><span><GitBranch size={16}/> {upcoming ? "Up next" : "Review level"}</span>
          <small>{featured.fen.includes(" w ") ? "White" : "Black"} to move</small></div>
        <div className={s.diagram}><Diagram fen={featured.fen}/></div>
        <h2>{featured.title}</h2>
        <p>{featured.prompt}</p>
        <Link className={learn.primary} href={link(featured)}>
          {upcoming ? <Play size={15} fill="currentColor"/> : <RotateCcw size={15}/>}
          {upcoming ? "Start position" : "Review position"}
        </Link>
      </article>
      <div className={s.list}>
        <h2>{calculationLevels[active]} positions</h2>
        <p>{descriptions[active]}</p>
        {cards.map((item, index) => <Link key={item.id} href={link(item)} data-done={solved(item)}>
          <span>{solved(item) ? <Check size={17} aria-label="Solved"/> : String(index + 1).padStart(2, "0")}</span>
          <div><strong>{item.title}</strong>
            <small>{item.fen.includes(" w ") ? "White" : "Black"} · {Math.ceil(item.choices[0].line.split(" ").length / 2)} moves</small>
          </div>
          <ChevronRight size={16}/>
        </Link>)}
        <details><summary><Swords size={15}/> How to practise</summary>
          <p>Explore at least two candidates. Play the reply you expect for each, then return to the original position and play your chosen move.</p>
          <p>Finish the combination against the recorded replies. Open the calculation tree to compare your predictions with other defences. One solved line completes the position.</p>
        </details>
      </div>
    </div>
  </section>;
}
