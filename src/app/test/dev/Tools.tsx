import { useState, type CSSProperties } from "react";
import { useTheme } from "@/app/useTheme";
import { Chess } from "chess.js";
import { Check, Play, RotateCcw } from "lucide-react";
import { buddyExamples, buddyNames, greetings } from "@/app/buddyChat";
import { Buddy } from "@/app/components/ToTChat";
import type { MascotMood } from "@/app/components/ToTMascot";
import { RewardCelebration } from "@/app/components/RewardCelebration";
import { ChapterPiece } from "@/app/components/chess/ChapterPieces";
import { chapterThemes, themes } from "@/app/themes";
import { Piece, sets } from "@/app/components/chess/PieceArt";
import { chapters, levels } from "@/app/components/puzzles/village";
import { bots } from "@/lib/bots";
import { medals } from "@/lib/botMastery";
import { initialAccount, presets, rewards, type Account, type DemoProps } from "./demo";
import { Village } from "./Rewards";
import s from "./console.module.css";

export function Progression({ page, account, update }: DemoProps & { page: string }) {
  if (page === "Bot Mastery") return <section className={s.box}>
    <h2>Bot mastery</h2>
    <p>Simulate badges earned in order. Collect all five to earn the Legendary card.</p>
    {bots.map(({ name }, index) => <label key={name} className={s.setting}>
      {name}
      <select value={account.mastery[index]} onChange={e => update({
        mastery: account.mastery.map((value, i) => i === index ? Number(e.target.value) : value),
      })}>
        <option value={0}>No badges</option>
        {medals.map((medal, i) => <option key={medal.name} value={i + 1}>{i + 1} · {medal.name}</option>)}
      </select>
    </label>)}
  </section>;

  const key = page === "Puzzle Village" ? "completed" : page === "Daily Streaks" ? "streak" : "rating";
  const max = { completed: levels.length, streak: 365, rating: 3500 }[key];
  return <>
    {key === "completed" && <Village account={account} />}
    <section className={s.box}>
      <h2>{key === "completed" ? "Completed levels" : page}</h2>
      <label className={s.slider}>
        <input aria-label={page} type="range" min="0" max={max} value={account[key]}
          onChange={e => update({ [key]: Number(e.target.value) })} />
        <output>{account[key]}</output>
      </label>
      <div className={s.actions}>
        <button className={s.secondary} onClick={() => update({ [key]: 0 })}>Reset</button>
        {key === "completed" ? chapters.map(chapter => <button className={s.secondary} key={chapter.number}
          onClick={() => update({ completed: chapter.last })}>Finish chapter {chapter.number}</button>)
          : <button className={s.secondary} onClick={() => update({ [key]: initialAccount[key] })}>Restore default</button>}
      </div>
    </section>
  </>;
}

function AnimationPreview() {
  const [item, select] = useState(rewards[0]);
  const [replay, play] = useState(0);
  const [sound, setSound] = useState(true);
  return <section className={s.box}>
    <div className={s.actions}>
      <select aria-label="Animation" value={item.id} onChange={e => { select(rewards.find(i => i.id === e.target.value)!); play(0); }}>
        {rewards.map(i => <option key={i.id} value={i.id}>{i.category} / {i.name}</option>)}
      </select>
      <label className={s.check}><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Sound</label>
      <button className={s.primary} onClick={() => play(n => n + 1)}><Play size={15} /> Replay</button>
    </div>
    <div className={s.stage}>
      <RewardCelebration key={item.id + replay} items={[item]} sound={sound && replay > 0} animation />
    </div>
  </section>;
}

function Buddies() {
  const [name, setName] = useState<(typeof buddyNames)[number]>("Ember Fox");
  const [compare, setCompare] = useState(false);
  const [mood, setMood] = useState<MascotMood>("thinking");
  const line = mood === "thinking" ? "fork" : mood === "alert" ? "loss" : "win";
  return <section className={s.box}>
    <div className={s.actions}>
      <select aria-label="Buddy" value={name} onChange={e => setName(e.target.value as typeof name)}>
        {buddyNames.map(buddy => <option key={buddy}>{buddy}</option>)}
      </select>
      <select aria-label="Mood" value={mood} onChange={e => setMood(e.target.value as MascotMood)}>
        {["idle", "thinking", "good", "great", "brilliant", "alert", "celebration", "checkmate"].map(m => <option key={m}>{m}</option>)}
      </select>
    </div>
    <label className={s.check}><input type="checkbox" checked={compare} onChange={e => setCompare(e.target.checked)} /> Compare all buddies</label>
    <div className={compare ? "grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-4" : ""}>
      {(compare ? buddyNames : [name]).map(buddy => <div key={buddy} className={s.stage}>
        <strong>{buddy}</strong>
        <div className={s.reveal} key={buddy + mood}><Buddy name={buddy} mood={mood} /></div>
        <p>{buddy === "ToT" || mood === "idle" ? greetings[buddy] : buddyExamples[buddy][line]}</p>
      </div>)}
    </div>
  </section>;
}

function Sandbox() {
  const { boardPalette, boardColors, boardState } = useTheme();
  const boards = [...themes, ...chapterThemes];
  const armies = [...sets, ...chapterThemes];
  const [boardName, chooseBoard] = useState("");
  const [armyName, chooseArmy] = useState(sets[0].name);
  const theme = boards.find(t => t.name === boardName) ?? boardPalette;
  const colors = boardName ? theme.board : boardColors;
  const army = armies.find(t => t.name === armyName) ?? sets[0];
  const [board, setBoard] = useState(() => new Chess());
  const [fen, setFen] = useState(board.fen());
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState(false);
  const squares = board.board().flat();
  function load(position?: string) {
    try {
      const next = new Chess(position);
      setBoard(next);
      setFen(next.fen());
      setError(false);
    } catch {
      setError(true);
    }
  }
  return <section className={s.box}>
    <form className={s.actions} onSubmit={e => { e.preventDefault(); load(fen); }}>
      <input className={s.fen} aria-label="FEN" value={fen} onChange={e => setFen(e.target.value)} />
      <button className={s.primary}>Load FEN</button>
      <button type="button" className={s.secondary} onClick={() => setFlipped(!flipped)}>Flip board</button>
      <button type="button" className={s.secondary} onClick={() => load()}>Reset</button>
    </form>
    {error && <p role="alert">Invalid position. Check the FEN and try again.</p>}
    <div className={s.actions}>
      <select aria-label="Board theme" value={boardName} onChange={e => chooseBoard(e.target.value)}>
        <option value="">Current board</option>
        {boards.map(t => <option key={t.name}>{t.name}</option>)}
      </select>
      <select aria-label="Piece set" value={armyName} onChange={e => chooseArmy(e.target.value)}>
        {armies.map(t => <option key={t.name}>{t.name}</option>)}
      </select>
    </div>
    <div data-custom={!!boardName} role="img" aria-label={"Board position " + board.fen()} className={s.board}
      data-board-state={boardName ? undefined : boardState}
      style={{ "--square-light": colors[0], "--square-dark": colors[1] } as CSSProperties}>
      {(flipped ? squares.reverse() : squares).map((piece, i) => <span key={i} style={{ backgroundImage: "texture" in theme ? theme.texture : undefined }}>
        {piece && ("chapter" in army ? <ChapterPiece theme={army} white={piece.color === "w"}
          kind={piece.type.toUpperCase() as Uppercase<typeof piece.type>} />
          : <Piece code={piece.color === "w" ? piece.type.toUpperCase() : piece.type} set={army} />)}
      </span>)}
    </div>
  </section>;
}

function Profile({ account, update, cosmetics }: DemoProps & { cosmetics: boolean }) {
  return <section className={s.box}>
    <div className={s.identity}>
      <div className={s.avatar}><Buddy name="Jade Ronin" mood="idle" /></div>
      <div><h2 style={{ color: account.color }}>KnightShift</h2><p>{account.title} · {account.role} view</p></div>
    </div>
    {cosmetics ? <>
      <label className={s.setting}>Profile title
        <input value={account.title} maxLength={32} onChange={e => update({ title: e.target.value })} />
      </label>
      <label className={s.setting}>Username color
        <input type="color" value={account.color} onChange={e => update({ color: e.target.value })} />
      </label>
    </> : <label className={s.setting}>View demo profile as
      <select value={account.role} onChange={e => update({ role: e.target.value })}>
        {["Guest", "User", "Member", "Dev"].map(role => <option key={role}>{role}</option>)}
      </select>
    </label>}
  </section>;
}

type Saved = { name: string; account: Account };
export function Tools({ page, saved, ...props }: DemoProps & { page: string; saved: Saved[] }) {
  const { account, update } = props;
  switch (page) {
    case "Animation Playground": return <AnimationPreview />;
    case "Chess Sandbox": return <Sandbox />;
    case "AI & Buddies": return <Buddies />;
    case "Account Simulation":
    case "Dev Cosmetics": return <Profile {...props} cosmetics={page === "Dev Cosmetics"} />;
    case "Feature Flags": return <section className={s.box}>
      <h2>Preview flags</h2>
      {["Animated boards", "Experimental coach", "Early access themes"].map(flag => {
        const active = account.flags.includes(flag);
        return <div className={s.setting} key={flag}>{flag}
          <button className={s.secondary} role="switch" aria-label={flag} aria-checked={active}
            onClick={() => update({ flags: active ? account.flags.filter(f => f !== flag) : [...account.flags, flag] })}>
            {active && <Check size={15} />}{active ? "On" : "Off"}
          </button>
        </div>;
      })}
    </section>;
    case "Save States": return <section className={s.box}>
      <h2>Snapshots &amp; presets</h2>
      {[...saved, ...Object.entries(presets).map(([name, account]) => ({ name, account }))].map(({ name, account: data }, i) =>
        <div key={i} className={s.setting}>
          <div><strong>{name}</strong><small>{data.completed} levels complete · {Object.keys(data.overrides).length} overrides</small></div>
          <button className={s.secondary} onClick={() => update(data, "Restored " + name)}><RotateCcw size={15} />Restore</button>
        </div>)}
    </section>;
    default: return <section className={s.box}>
      <h2>Demo account data</h2>
      <pre className={s.json}>{JSON.stringify(account, null, 2)}</pre>
      <button className={s.secondary} onClick={() => update({ overrides: {} }, "Restored automatic unlocks")}>
        <RotateCcw size={15} />Clear overrides
      </button>
    </section>;
  }
}
