"use client";

import { useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, LayoutDashboard, RotateCcw, Sparkle } from "lucide-react";
import { ChapterBadge } from "../components/puzzles/VillageCard";
import { chapters } from "../components/puzzles/village";
import { chapterThemes, themes } from "../themes";
import s from "./NotificationLab.module.css";

const allThemes = [...themes, ...chapterThemes];
const styles = ["Dot", "Ring", "Pulse", "Count", "Spark", "Pill", "Pulse + Count"] as const;
type Style = typeof styles[number];

const colors = [
  { name: "Red", dot: "var(--color-red-500)", tag: "var(--color-red-600)", ink: "white" },
  { name: "Orange", dot: "#ff8b46", tag: "#ff8b46", ink: "#351905" },
  { name: "Gold", dot: "#ffce40", tag: "#ffce40", ink: "#302100" },
  { name: "Mint", dot: "#46e3b4", tag: "#46e3b4", ink: "#062f26" },
  { name: "Blue", dot: "#64afff", tag: "#64afff", ink: "#081f42" },
  { name: "Violet", dot: "#b19aff", tag: "#b19aff", ink: "#250f49" },
  { name: "Theme accent", dot: "var(--primary)", tag: "var(--primary)", ink: "var(--primary-foreground)" },
] as const;

function palette(color: typeof colors[number]) {
  // Resolve the accent on each themed sample, including the comparison grid.
  return { "--dot": color.dot, "--tag": color.tag, "--tag-ink": color.ink } as CSSProperties;
}

function Marker({ design, reward = false }: { design: Style; reward?: boolean }) {
  return (
    <span aria-hidden="true" className={reward ? s.tag : s.marker} data-design={design}>
      {design === "Spark" && <Sparkle size={12} fill="currentColor" />}
      {reward || design === "Pill" ? "New" : design.includes("Count") ? "3" : null}
    </span>
  );
}

function DashboardIcon({ design }: { design: Style }) {
  return <span className={s.icon}><LayoutDashboard size={19} /><Marker design={design} /></span>;
}

export default function NotificationLab({ pageTheme }: { pageTheme: string }) {
  const [design, chooseDesign] = useState<Style>("Dot");
  const [color, chooseColor] = useState<typeof colors[number]>(colors[0]);
  const [selection, chooseTheme] = useState("");
  const [play, replay] = useState(0);
  const preview = useRef<HTMLDivElement>(null);
  const active = selection || pageTheme;
  const index = allThemes.findIndex(theme => theme.name === active);
  const theme = allThemes[index];

  function step(direction: number) {
    chooseTheme(allThemes[(index + direction + allThemes.length) % allThemes.length].name);
  }

  return (
    <div data-notification-lab="">
      <div className={s.lab}>
        <div className={s.controls}>
          <h3>Style</h3>
          <div className={s.styles} role="group" aria-label="Notification style" data-theme={active} style={palette(color)}>
            {styles.map((style, i) => (
              <button key={style} aria-pressed={design === style} onClick={() => chooseDesign(style)}>
                <span className={s.sample}><LayoutDashboard size={21} /><Marker design={style} /></span>
                <span><small>2{"ABCDEFG"[i]}</small> {style}</span>
              </button>
            ))}
          </div>
          <h3>Color <span>{color.name}</span></h3>
          <div className={s.colors} role="group" aria-label="Notification color" data-theme={active}>
            {colors.map(option => (
              <button key={option.name} title={option.name} aria-label={option.name}
                aria-pressed={color === option} style={palette(option)} onClick={() => chooseColor(option)}>
                <span>{color === option && <Check size={15} strokeWidth={3} />}</span>
              </button>
            ))}
          </div>
        </div>
        <div ref={preview} className={s.preview} data-theme={theme.name} data-light={theme.light} style={palette(color)}>
          <div className={s.toolbar}>
            <div className={s.picker}>
              <button aria-label="Previous theme" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
              <label>
                <select aria-label="Preview theme" value={selection} onChange={event => chooseTheme(event.target.value)}>
                  <option value="">Page · {pageTheme}</option>
                  <optgroup label="Standard themes">
                    {themes.map(item => <option key={item.name}>{item.name}</option>)}
                  </optgroup>
                  <optgroup label="Chapter themes">
                    {chapterThemes.map(item => <option key={item.name}>{item.name}</option>)}
                  </optgroup>
                </select>
                <ChevronDown size={15} />
              </label>
              <button aria-label="Next theme" onClick={() => step(1)}><ChevronRight size={18} /></button>
            </div>
            <button className={s.replay} aria-label="Replay notification" onClick={() => replay(n => n + 1)}>
              <RotateCcw size={15} /><span>Replay</span>
            </button>
          </div>
          <div key={play} className={s.flow} data-playing={play > 0} role="group" aria-label="Achievement notification preview">
            <div className={s.nav}><DashboardIcon design={design} />Dashboard</div>
            <ArrowRight size={18} />
            <div className={s.tab}>Achievements<Marker design={design} /></div>
            <ArrowRight size={18} />
            <div className={s.reward}>
              <ChapterBadge chapter={chapters[0]} />
              <strong>{chapters[0].title}</strong>
              <span>Conquered</span>
              <Marker design={design} reward />
            </div>
          </div>
          <div className={s.summary}>
            <span>{design} · {color.name}</span>
            <span>{theme.name} · {theme.light ? "Light" : "Dark"}</span>
          </div>
        </div>
      </div>
      <div className={s.compare}>
        <h3>All themes <span>{allThemes.length}</span></h3>
        <p>Pick a theme to preview it above. Theme accent follows each palette.</p>
      </div>
      <div className={s.themes} role="group" aria-label="Compare notifications across themes">
        {allThemes.map(item => (
          <button key={item.name} data-theme={item.name} data-light={item.light} style={palette(color)}
            aria-label={item.name} aria-pressed={item.name === active} onClick={() => {
              chooseTheme(item.name);
              preview.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
            }}>
            <DashboardIcon design={design} />
            <span className={s.name}>{item.name}
              <small>{"chapter" in item ? "Chapter " + item.chapter : item.light ? "Light" : "Dark"}</small>
            </span>
            <Marker design={design} reward />
          </button>
        ))}
      </div>
    </div>
  );
}
