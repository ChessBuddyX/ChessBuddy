"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, ChartNoAxesCombined, ChevronLeft, ChevronRight,
  ClipboardCheck, Palette, SlidersHorizontal, X,
} from "lucide-react";
import { reviewName, REVIEW_DEPTHS, type ReviewDepth } from "@/backend/lib/game-review/config";
import { palette, meanings } from "../components/review/classification";
import { themes } from "../themes";
import { useTheme } from "../useTheme";
import css from "./page.module.css";

const designs = [
  { name: "Accuracy dials", skin: css.dials },
  { name: "Move inspector", skin: css.inspector },
  { name: "Evaluation timeline", skin: css.timeline },
];
const players = ["White", "Black"] as const;
const accuracy = [71.8, 92.4];
const views = ["Moves", "Graph", "Counts"] as const;
type View = (typeof views)[number];

// One illustrative game shared by the three previews. Scores are from White's perspective.
const sample = [
  ["e4", "book", 0.2], ["e5", "book", 0.2],
  ["Nf3", "book", 0.18], ["Nc6", "book", 0.22],
  ["Bc4", "book", 0.16], ["Bc5", "book", 0.2],
  ["d3", "good", 0.1], ["d6", "good", 0.16],
  ["Ng5", "inaccuracy", -0.55, "O-O", "Castling protects your king before you start an attack on f7."],
  ["Nh6", "inaccuracy", 0.12, "Qf6", "The knight covers f7 but has little room on the edge of the board."],
  ["Qh5", "mistake", -1.12, "Nf3", "The queen joins the attack too early. Bring the knight back to help defend your king."],
  ["Qf6", "best", -1.12],
  ["Nc3", "blunder", -4.6, "O-O", "Black can take f2 with check. Castling first puts the rook on f1 to defend the pawn."],
  ["Qxf2+", "great", -4.5],
  ["Kd1", "good", -4.9],
  ["Bg4+", "best", -5.1, "Bg4+", "The bishop checks the king and attacks the queen on h5 at the same time."],
  ["Qxg4", "good", -5.2],
  ["Nxg4", "best", -5.3],
] as const;
const moves = sample.map(([san, quality, score, best, note], index) => ({
  index, quality, score, best, note,
  side: players[index % 2],
  notation: Math.floor(index / 2 + 1) + (index % 2 ? "..." : ". ") + san,
}));
const categories = [...new Set(moves.map(move => move.quality))];

function useReviewPreview() {
  const [view, setView] = useState<View>("Moves");
  const [side, setSide] = useState("Both sides");
  const [quality, setQuality] = useState("All errors");
  const [index, setIndex] = useState(12);
  const [depth, setDepth] = useState<ReviewDepth>(24);
  const [player, setPlayer] = useState("White");
  const [setup, setSetup] = useState(false);

  function filter(color: string, category: string) {
    return moves.filter(move => (color === "Both sides" || move.side === color) &&
      (category === "All moves" || (category === "All errors"
        ? ["inaccuracy", "mistake", "blunder"].includes(move.quality)
        : category === move.quality)));
  }

  const matches = filter(side, quality);
  function select(color: string, category: string) {
    setSide(color);
    setQuality(category);
    const first = filter(color, category)[0];
    if (first) setIndex(first.index);
    setView("Moves");
  }
  function jump(to: number) {
    if (!matches.some(move => move.index === to)) {
      setQuality("All moves");
      setSide("Both sides");
    }
    setIndex(to);
  }
  return { view, setView, side, quality, select, index, jump, matches, depth, setDepth, player, setPlayer, setup, setSetup };
}
type Preview = ReturnType<typeof useReviewPreview>;

function Accuracy({ player }: Preview) {
  return (
    <div className={css.accuracy}>
      {players.map((color, i) => (
        <div key={color} className={css.score} style={{ "--value": accuracy[i] + "%" } as CSSProperties}>
          <span>{color}{player === color && " · You"}</span>
          <strong>{accuracy[i]}%</strong>
          <small>Accuracy</small>
        </div>
      ))}
    </div>
  );
}

function Graph({ index, jump }: Preview) {
  const x = (i: number) => 300 * i / (moves.length - 1);
  const y = (value: number) => 42 - value * 6;
  const points = moves.map(m => x(m.index) + "," + y(m.score)).join(" ");
  const current = moves[index];
  return (
    <div className={css.graph}>
      <div className={css.row}>
        <ChartNoAxesCombined size={16} /> Evaluation
        <b>{current.notation} · {current.score > 0 ? "+" : ""}{current.score.toFixed(2)}</b>
      </div>
      <svg viewBox="-5 0 310 84" aria-hidden="true">
        <line x2="300" y1="42" y2="42" stroke="var(--muted)" strokeDasharray="3 5" />
        <polygon points={`0,42 ${points} 300,42`} fill="var(--purple)" opacity=".2" />
        <polyline points={points} fill="none" stroke="var(--purple)" strokeWidth="2.5" />
        <line x1={x(index)} x2={x(index)} y1="3" y2="81" stroke="var(--primary)" />
        <circle cx={x(index)} cy={y(current.score)} r="4.5" fill="var(--primary)" />
      </svg>
      <input type="range" min={0} max={moves.length - 1} value={index} aria-label="Review position"
        aria-valuetext={current.notation} onChange={e => jump(e.target.valueAsNumber)} />
    </div>
  );
}

function MoveInspector({ index, jump, side, quality, select, matches }: Preview) {
  const position = matches.findIndex(move => move.index === index);
  const move = matches[position];
  return (
    <div className={css.inspection}>
      <div className={css.filters}>
        <select aria-label="Player" value={side} onChange={e => select(e.target.value, quality)}>
          {["Both sides", ...players].map(label => <option key={label}>{label}</option>)}
        </select>
        <select aria-label="Move quality" value={quality} onChange={e => select(side, e.target.value)}>
          {["All errors", "All moves", ...categories].map(label => <option key={label}>{label}</option>)}
        </select>
      </div>
      {move ? (
        <>
          <div className={css.detail} aria-live="polite">
            <div className={css.row}>
              <strong>{move.notation}</strong>
              <b style={{ color: palette[move.quality] }}>{move.quality}</b>
            </div>
            <p>{move.note ?? meanings[move.quality]}</p>
            {move.best && <span>Best move <strong>{move.best}</strong></span>}
          </div>
          <div className={css.step}>
            <button aria-label="Previous move" disabled={!position} onClick={() => jump(matches[position - 1].index)}><ChevronLeft size={17} /></button>
            <span>{position + 1} of {matches.length}</span>
            <button disabled={matches.length === 1} onClick={() => jump(matches[(position + 1) % matches.length].index)}>
              {position + 1 === matches.length ? "First" : "Next"} <ChevronRight size={16} />
            </button>
          </div>
        </>
      ) : <p className={css.detail}>No matching moves. Try both sides or a different quality.</p>}
    </div>
  );
}

function Counts({ select }: Preview) {
  return (
    <table className={css.counts}>
      <thead><tr><th>Move quality</th>{players.map(side => <th key={side}>{side}</th>)}</tr></thead>
      <tbody>{categories.map(category => (
        <tr key={category}>
          <th style={{ color: palette[category] }}>{category}</th>
          {players.map(side => {
            const count = moves.filter(m => m.side === side && m.quality === category).length;
            return <td key={side}><button disabled={!count} aria-label={`Review ${count} ${side} ${category} moves`} onClick={() => select(side, category)}>{count}</button></td>;
          })}
        </tr>
      ))}</tbody>
    </table>
  );
}

function ReviewPanel(props: Preview & { timeline: boolean }) {
  const { view, setView, setup, setSetup, depth, setDepth, player, setPlayer, timeline } = props;
  return (
    <div className={css.panel}>
      <div className={css.row}>
        <ClipboardCheck size={19} />
        <div>
          <h3>{setup ? "Set up your review" : reviewName(depth) + " review"}</h3>
          <small>Depth {depth} · {moves.length} half-moves</small>
        </div>
        <button aria-label={setup ? "Close settings" : "Review settings"} onClick={() => setSetup(!setup)}>
          {setup ? <X size={17} /> : <SlidersHorizontal size={17} />}
        </button>
      </div>
      {setup ? (
        <div className={css.setup}>
          <h4>Which side did you play?</h4>
          <div className={css.tabs}>
            {[...players, "Study only"].map(choice => (
              <button key={choice} aria-pressed={player === choice} onClick={() => setPlayer(choice)}>{choice}</button>
            ))}
          </div>
          <h4>Review depth</h4>
          {REVIEW_DEPTHS.map(value => (
            <button key={value} aria-pressed={depth === value} onClick={() => setDepth(value)}>
              {reviewName(value)} <small>Depth {value}</small>
            </button>
          ))}
          <button onClick={() => setSetup(false)}>Preview results <ArrowRight size={16} /></button>
        </div>
      ) : (
        <>
          <Accuracy {...props} />
          {timeline && view !== "Graph" && <Graph {...props} />}
          <div role="group" aria-label="Review sections" className={css.tabs}>
            {views.map(name => <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>{name}</button>)}
          </div>
          {view === "Counts" ? <Counts {...props} /> : (
            <>
              {view === "Graph" && <Graph {...props} />}
              <MoveInspector {...props} />
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function ReviewStudio() {
  const { theme } = useTheme();
  const [color, setColor] = useState<string>();
  const preview = useReviewPreview();
  return (
    <main className={css.page} data-theme={color ?? theme.name}>
      <div className={css.container}>
        <div className={css.toolbar}>
          <Link href="/games"><ArrowLeft size={16} /> My games</Link>
          <label>
            <Palette size={16} />
            <select aria-label="Preview palette" value={color ?? theme.name} onChange={e => setColor(e.target.value)}>
              {themes.map(({ name }) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <h1>Review tab studio</h1>
        <p>Compare three sidebar designs using the same sample game. Moves, filters and settings stay in sync.</p>
        <div className={css.gallery}>
          {designs.map(({ name, skin }, i) => (
            <section key={name} className={skin} aria-label={name}>
              <h2 className={css.caption}><span>0{i + 1}</span>{name}</h2>
              <ReviewPanel {...preview} timeline={skin === css.timeline} />
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
