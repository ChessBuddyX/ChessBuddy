import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, ArrowRightLeft, Check, CircleAlert, Flag, RotateCcw, Shield, Timer, Trophy } from "lucide-react";
import { clockRound, practicalDrills, practicalLevels, practicalPosition, practicalSkills, type PracticalDrill } from "@/lib/practical";
import DrillCourse from "../DrillCourse";
import { Diagram } from "../TechniqueCatalog";
import DecisionBoard, { type Progress, type Result } from "./DecisionBoard";
import learn from "../learn.module.css";
import s from "./Practical.module.css";

const home = "/learn?tab=practical-chess";
const icons = { trade: ArrowRightLeft, blunder: CircleAlert, save: Shield, convert: Flag };
const side = (card: PracticalDrill) => card.side === "white" ? "White to move" : "Black to move";
type Props = Progress & {
  drill?: PracticalDrill; completed: string[]; guest: boolean; level: number; skill: string | null; timed: boolean;
};

export default function PracticalChess({ drill, completed, guest, level, skill, timed, ...progress }: Props) {
  if (timed) return <Challenge level={practicalLevels[level] ? level : 0} completed={completed} {...progress}/>;
  return <DrillCourse<PracticalDrill> title="Practical Chess" home={home}
    drills={practicalDrills} skills={practicalSkills} levels={practicalLevels} icons={icons}
    drill={drill} skill={skill} level={level} completed={completed} guest={guest}
    sideLabel={side} detail={() => "Untimed"}
    preview={item => <Diagram fen={practicalPosition(item).fen} side={item.side}/>}
    actions={active => <Link className={s.challenge} href={home + "&mode=clock&tier=" + (active + 1)}>
      <Timer size={20}/><strong>Clock challenge</strong>
      <span>8 mixed decisions · {practicalLevels[active]}</span><ArrowRight size={17}/>
    </Link>}
    player={(next, back) => drill && <DecisionBoard drill={drill} next={next} home={back} {...progress}/>}/>;
}

function Challenge({ level, completed, ...progress }: Pick<Props, "level" | "completed"> & Progress) {
  const [seconds, setSeconds] = useState(30);
  const [cards, setCards] = useState<PracticalDrill[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const index = results.length;
  const correct = results.filter(result => result.choice === "best").length;
  const current = cards[index];
  const back = home + "&tier=" + (level + 1);

  function start() {
    setCards(clockRound(level, completed));
    setResults([]);
  }

  return <>
    <div className={learn.lessonHeading} data-strategy="true">
      <div>
        <div className={learn.lessonMeta}>
          <Link className={learn.back} href={back}><ArrowLeft size={15}/> Practical Chess</Link>
          <span className={learn.eyebrow}>{practicalLevels[level]} · Clock challenge</span>
        </div>
        <h1>{current?.title ?? (index ? "Round summary" : "Play against the clock")}</h1>
      </div>
      {current && <strong className={s.counter}>{index + 1} / {cards.length}</strong>}
    </div>
    {current ? <DecisionBoard key={current.id} drill={current} home={back} {...progress}
      clock={{ seconds, last: index === cards.length - 1, advance: result => setResults([...results, result]) }}/> :
      <section className={s.panel}>
        {index ? <>
          <h2><Trophy size={22}/> {correct}/{cards.length} correct</h2>
          <p>{results.filter(item => item.choice === "timeout").length} timed out · {(results.reduce((sum, r) => sum + r.ms, 0) / 1000).toFixed(1)}s total.
            Open any position to practise without a clock.</p>
          <ul>{cards.map((card, i) => {
            const { choice, ms } = results[i];
            return <li key={card.id}>
              <Link href={home + "&drill=" + card.id} data-result={choice}>
                {choice === "best" ? <Check size={17}/> : choice === "timeout" ? <Timer size={17}/> : <RotateCcw size={17}/>}
                <span>{card.title}</span><small>{choice === "timeout" ? "Time’s up" :
                  (choice === "best" ? "Correct" : "Missed") + " · " + (ms / 1000).toFixed(1) + "s"}</small>
              </Link>
            </li>;
          })}</ul>
        </> : <>
          <h2><Timer size={22}/> 8 decisions across all four skills</h2>
          <p>Play as both colours. Pick one of two moves before the clock runs out. You get one try per position.</p>
          <p>Take as long as you like to compare the lines between decisions. Correct choices count towards your course progress.</p>
        </>}
        <fieldset>
          <legend>{index ? "Next round" : "Time per decision"}</legend>
          <div className={learn.filters}>{[10, 30, 60].map(time => <button key={time}
            aria-pressed={time === seconds} onClick={() => setSeconds(time)}>{time}s</button>)}</div>
        </fieldset>
        <button className={learn.primary} onClick={start}>
          {index ? "Play another round" : "Start round"} <ArrowRight size={16}/>
        </button>
      </section>}
  </>;
}
