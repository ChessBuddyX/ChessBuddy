"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { ArrowRight, Download, Waves, Zap } from "lucide-react";
import { reactions, portraitUrl, type Reaction } from "@/lib/reef/portraits";
import { cast } from "@/lib/reef/cast";
import styles from "./reef.module.css";
import { LegendaryUnlock } from "@/app/components/LegendaryCard";
import { bots } from "@/lib/bots";

const number = (n: number) => String(n + 1).padStart(2, "0");
const accent = (color: string) => ({ "--accent": color }) as CSSProperties;

export default function Gallery({ portraits }: { portraits: string[] }) {
  const [reaction, setReaction] = useState<Reaction>("Neutral");
  const [selected, select] = useState(0);
  const [preview, show] = useState<number | null>(null);
  const [lines, setLines] = useState(() => cast.map(() => 0));
  const hero = cast[selected];
  const line = lines[selected];
  const file = portraitUrl(hero.id, portraits[selected], reaction);
  const filename = hero.id + (reaction === "Neutral" ? "" : "-" + reaction.toLowerCase()) + ".svg";

  return <main className={styles.page} style={accent(hero.color)}>
    <div className={styles.wrap}>
      <header className={styles.header}>
        <div className={styles.brand}><Waves size={30} strokeWidth={3}/> ChessBuddy</div>
        <span>Character lab &nbsp; / &nbsp; Vol. 01</span>
      </header>
      <div className={styles.heading}>
        <h1>Reef <em>Kaisen</em></h1>
        <p>Five sea creatures. One cursed reef.<br />A Jujutsu Kaisen parody.</p>
      </div>
      <section className="mb-6">
        <h2 className="mb-2 font-bold">Preview Legendary unlocks</h2>
        <div className="flex flex-wrap gap-2">
          {bots.map((bot, i) => <button key={bot.id} type="button" onClick={() => show(i)}
            className="cursor-pointer rounded-xl border px-3 py-2 text-sm hover:bg-white/10" style={{ color: bot.color }}>{bot.name}</button>)}
        </div>
        {preview !== null && <LegendaryUnlock index={preview} close={() => show(null)} />}
      </section>
      <div className={styles.layout}>
        <nav className={styles.roster} aria-label="Choose a character">
          {cast.map((item, i) => <button key={item.id} style={accent(item.color)} type="button"
            aria-label={item.first + " " + item.name} aria-pressed={i === selected} onClick={() => select(i)}>
            <Image src={"/reef/" + item.id + ".svg"} unoptimized alt="" width={70} height={70}/>
            <span>{item.name}<small>{item.species}</small></span>
          </button>)}
        </nav>
        <section className={styles.profile} aria-label="Character profile">
          <div className={styles.studio}>
            <div className={styles.art}>
              <Image unoptimized src={file} alt={hero.name + ", " + hero.species + " · " + reaction} width={440} height={440} />
            </div>
            <div className={styles.caption}>
              <span>{hero.species}</span>
              <a href={file} download={filename} aria-label={"Download " + hero.name + " " + reaction + " SVG"}>
                <Download size={15}/> SVG
              </a>
            </div>
            <div role="group" aria-label="Test reactions" className={styles.reactions}>
              {reactions.map(mood => <button key={mood} type="button" aria-pressed={reaction === mood}
                onClick={() => setReaction(mood)}>{mood}</button>)}
            </div>
          </div>
          <div className={styles.detail}>
            <div className={styles.role}><Zap size={15} fill="currentColor"/>{hero.title}</div>
            <h2><small>{hero.first}</small>{hero.name}</h2>
            <div className={styles.source}>Inspired by {hero.inspiration}</div>
            <p>{hero.bio}</p>
            <blockquote aria-live="polite" aria-atomic="true">“{hero.lines[line]}”</blockquote>
            <div className={styles.tools}>
              <button type="button" onClick={() => setLines(prev => prev.map((n,i) => i === selected ? (n+1) % hero.lines.length : n))}>
                Next line <ArrowRight size={17}/>
              </button>
              <span>{number(line)} / {hero.lines.length.toString().padStart(2,"0")}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  </main>;
}
