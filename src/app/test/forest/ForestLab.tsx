"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import {
  ArrowLeft, ArrowUpRight, ChevronRight, ChessKnight, Download, RefreshCw, Trees,
} from "lucide-react";
import { bots } from "@/lib/bots";
import { forest, forestPortrait } from "@/lib/forest/cast";
import { examples, scripts, speak } from "@/lib/forest/dialogue";
import { reactions, type Reaction } from "@/lib/reef/portraits";
import ForestMatch from "./ForestMatch";
import s from "./forest.module.css";

export type Character = typeof forest[number];
const tint = (color: string) => ({ "--tint": color }) as CSSProperties;

const situationLabel: Record<Reaction, string> = {
  Neutral: "Before the game", Happy: "You castled", Angry: "You took a piece", Shocked: "You gave check",
  Thinking: "You moved a knight", Scary: "You are in check", Sad: "You won", Victory: "Bot won",
};

export default function ForestLab({ portraits }: { portraits: string[] }) {
  const [selected, select] = useState(0);
  const [mood, setMood] = useState<Reaction>("Neutral");
  const [line, setLine] = useState(0);
  const [match, setMatch] = useState<{ opening: ReturnType<typeof speak> } | null>(null);
  const bot = forest[selected];
  const source = portraits[selected];
  const lines = scripts[bot.id][examples[mood]];
  const text = lines[line].replace("@", "knight");
  const image = forestPortrait(bot, source, mood);
  function another(reaction: Reaction) {
    // Sampling an expression should not consume the next game's dialogue.
    setMood(reaction);
    setLine(reaction === mood ? (line + 1) % lines.length : 0);
  }
  function play() {
    setMatch({ opening: speak(bot.id, "opening") });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return <main className={s.lab} style={tint(bot.color)}>
    <div className={s.wrap}>
      <header className={s.header}>
        <Link href="/test"><Trees aria-hidden /> ChessBuddy <span>Character lab</span></Link>
        {match ? <button onClick={() => setMatch(null)}><ArrowLeft size={16} /> Forest Dojo</button>
          : <Link href="/test/reef">Reef bots <ArrowUpRight size={16} /></Link>}
      </header>

      {match ? <ForestMatch key={match.opening.text} bot={bot} source={source}
        opening={match.opening} rematch={play} exit={() => setMatch(null)} /> : <>
        <div className={s.heading}>
          <h1>Forest <em>Dojo</em></h1>
          <p>Pick a shinobi, try their reactions or play a practice game.</p>
        </div>
        <nav aria-label="Choose an opponent" className={s.roster}>
          {forest.map((item, i) => <button key={item.id} type="button" style={tint(item.color)}
            aria-pressed={i === selected} onClick={() => {
              if (i !== selected) {
                select(i);
                setMood("Neutral");
                setLine(0);
              }
            }}>
            <Image src={"/forest/" + item.id + ".svg"} unoptimized alt="" width={76} height={76}/>
            <span>{item.name}<small>{item.species}</small></span>
          </button>)}
        </nav>
        <section className={s.studio} aria-label="Character preview">
          <div className={s.stage}>
            <div className={s.number}>No. 0{selected + 1}</div>
            <a href={image} download={bot.id + "-" + mood.toLowerCase() + ".svg"}
              aria-label={"Download " + bot.name + " " + mood + " SVG"}><Download size={16} /> SVG</a>
            <Image key={bot.id} unoptimized className={s.hero} width={400} height={400}
              src={image} alt={bot.name + " · " + mood} />
            <div className={s.caption}>{bot.species}</div>
          </div>
          <div className={s.detail}>
            <div className={s.role}>{bot.title}</div>
            <div className={s.name}>
              <h2>{bot.name}</h2>
              <span><ChessKnight size={15} /> {bots[bot.profile].rating}</span>
            </div>
            <p>{bot.bio}</p>
            <div className={s.speech}>
              <div><span>{situationLabel[mood]}</span>
                <button onClick={() => another(mood)}>Next line <RefreshCw size={13}/></button></div>
              <blockquote aria-live="polite">“{text}”</blockquote>
            </div>
            <div className={s.moods} role="group" aria-label="Preview reactions">
              {reactions.map(reaction => <button key={reaction} title={situationLabel[reaction]}
                aria-pressed={reaction === mood} onClick={() => another(reaction)}>{reaction}</button>)}
            </div>
            <button className={s.primary} onClick={play}>Play {bot.name} <ChevronRight size={19}/></button>
          </div>
        </section>
      </>}
    </div>
  </main>;
}
