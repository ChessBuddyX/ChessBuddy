import { useState } from "react";
import { ArrowRight, Check, ChevronRight, Circle, Clock3, Play, Plus, Repeat2, Target, Trash2, Trophy } from "lucide-react";
import { currentCycle, cycleHistory, cycles, cycleStats, duration, type Collection, type TrainingSet } from "@/lib/woodpecker";
import { CardDialog } from "@/app/components/puzzles/VillageCard";
import { Diagram } from "../TechniqueCatalog";
import page from "../learn.module.css";
import s from "./Woodpecker.module.css";

interface Props {
  data: Collection;
  set?: TrainingSet;
  saving: boolean;
  select: (key: string) => void;
  create: (name: string, ids: string[], sourceKey?: string) => void;
  remove: (keys: string[]) => void;
  start: () => void;
}

function History({ set }: { set: TrainingSet }) {
  const [bestFirst, setBestFirst] = useState(false);
  const { byCycle, byBest, bestCycle, finished } = cycleHistory(set);
  const rows = bestFirst ? byBest : byCycle;
  const active = currentCycle(set) + 1;
  const last = finished.at(-1);
  const delta = last && byCycle[0].ms ? Math.round(100 * (1 - last.ms / byCycle[0].ms)) : 0;
  return (
    <section className={s.card}>
      <div className={s.row}><h2>Cycle history</h2><span>{finished.length} / {cycles} complete</span></div>
      <div className={`${page.filters} ${s.historySort}`} role="group" aria-label="Sort cycle history">
        <button aria-pressed={!bestFirst} onClick={() => setBestFirst(false)}>Cycle order</button>
        <button aria-pressed={bestFirst} onClick={() => setBestFirst(true)}>Best first</button>
      </div>
      <table className={s.history} aria-label="Cycle history">
        <thead><tr><th>Cycle</th><th>Accuracy</th><th>Time</th><th>Avg / puzzle</th></tr></thead>
        <tbody>{rows.map(({ cycle, results, ms, accuracy, average, complete }) => (
          <tr key={cycle} data-active={!complete && cycle === active}>
            <th scope="row">{cycle} {cycle === bestCycle
              ? <span className={s.best}><Trophy size={12}/>Best</span>
              : complete ? <Check size={14}/> : cycle === active && <span>Now</span>}</th>
            <td>{accuracy === null ? "—" : accuracy + "%"}</td>
            <td>{results.length ? duration(ms) : "—"}</td>
            <td>{results.length ? (average / 1000).toFixed(1) + "s" : "—"}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className={s.note}>{bestFirst
        ? "Each accuracy point takes 2 seconds off your time. The lowest adjusted time wins. Only completed cycles are ranked."
        : finished.length > 1
        ? "Cycle " + finished.length + " took " + (delta === 0 ? "the same time as" : Math.abs(delta) + "% " + (delta > 0 ? "less" : "more") + " time than") + " cycle 1."
        : "Accuracy measures the percentage of puzzles solved without hints or mistakes. The clock pauses when you leave the board."}</p>
    </section>
  );
}

export default function Dashboard(props: Props) {
  const { data, set, create, saving } = props;
  if (!set && data.unavailable) return <>
    <p role="alert">A position in this set is unavailable. Your history is preserved. Select another set or create one.</p>
    <MySets {...props}/>
  </>;
  if (!set) {
    const { starter } = data;
    return <div className={s.columns}>
      <article className={s.card}>
        <div className={s.feature}>
          <Diagram fen={starter.fen}/>
          <div>
            <span className={page.eyebrow}>Starter set</span>
            <h2>Tactical warm-up</h2>
            <p>8 puzzles · 7 cycles</p>
            <p>Practice forks, pins, skewers and mating patterns.</p>
            <button className={page.primary} disabled={saving} onClick={() => create("Tactical warm-up", starter.ids)}>
              <Play size={15} fill="currentColor"/>{saving ? "Preparing…" : "Start warm-up"}
            </button>
          </div>
        </div>
      </article>
      <section className={s.card}>
        <h2>How to train</h2>
        <ol className={s.steps}>
          <li><Target/><div><strong>Learn the patterns</strong><p>Take your time on the first pass. A hint lets you keep going.</p></div></li>
          <li><Repeat2/><div><strong>Repeat the set</strong><p>Return to the same positions. Look for the idea before moving.</p></div></li>
          <li><Clock3/><div><strong>Compare cycles</strong><p>Check your first-try accuracy and average time per puzzle after each pass.</p></div></li>
        </ol>
      </section>
    </div>;
  }
  const size = set.puzzles.length;
  const cycle = currentCycle(set);
  const stats = cycleStats(set, cycle);
  const done = stats.complete;
  const count = stats.results.length;
  const prior = cycle ? cycleStats(set, cycle - 1) : null;
  const summary = count || !prior ? stats : prior;
  const puzzle = set.puzzles[done ? 0 : count];

  return <>
    <div className={s.columns}>
      <section className={s.card}>
        <div className={s.feature}>
          <Diagram fen={puzzle.fen}/>
          <div>
            <span className={page.eyebrow}>{done ? "Training complete" : "Cycle " + (cycle + 1) + " of " + cycles}</span>
            <h2>{set.name}</h2>
            <p>{done ? "All seven cycles finished" : count + " / " + size + " solved"}</p>
            <progress max={size} value={count} aria-label="Puzzles this cycle"/>
            {done ? <button className={page.primary} disabled={saving}
              onClick={() => create(set.name.slice(0, 51) + " · Repeat", set.puzzles.map(p => p.id), set.key)}>
              Train again <Repeat2 size={16}/></button>
              : <button className={page.primary} disabled={saving} onClick={props.start}>
                {count ? "Resume cycle" : "Start cycle " + (cycle + 1)} <ArrowRight size={16}/>
              </button>}
          </div>
        </div>
        <div className={s.summary}>
          <h3>{!count && prior ? "Cycle " + cycle + " complete" : "Cycle " + (cycle + 1) + " results"}</h3>
          <dl>
            <div><dt>Accuracy</dt><dd>{summary.accuracy === null ? "—" : summary.accuracy + "%"}</dd></div>
            <div><dt>Time</dt><dd>{duration(summary.ms)}</dd></div>
            <div><dt>Assisted or missed</dt><dd>{summary.missedIds.length}</dd></div>
          </dl>
          {summary.missedIds.length > 0 && (
            <button className={s.subtle} disabled={saving}
              onClick={() => create(set.name.slice(0, 51) + " · Review", summary.missedIds, set.key)}>
              <Plus size={15}/>Create set from assisted and missed puzzles
            </button>
          )}
        </div>
        {prior && !done && <p className={s.note}>{prior.correct
          ? "Aim to beat " + duration(prior.ms) + " with at least " + prior.correct + " of " + size + " correct on the first try."
          : "Aim for your first unassisted solve before working on speed."}</p>}
      </section>
      <History set={set}/>
    </div>
    <MySets {...props}/>
  </>;
}

function MySets({ data, set, remove, select, saving }: Props) {
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [confirm, setConfirm] = useState(false);
  const current = data.sets.find(item => item.key === (set?.key ?? data.unavailable));
  if (!current) return null;
  const all = selected?.size === data.sets.length;

  function choose(key: string) {
    if (!selected) return select(key);
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  }

  return (
    <section className={s.card}>
      <div className={s.row}>
        <h2>My sets</h2>
        {selected ? <button className={s.subtle} onClick={() => setSelected(null)}>Cancel</button>
          : <button className={s.trash} disabled={saving} aria-label="Delete sets" title="Delete sets"
            onClick={() => setSelected(new Set())}><Trash2 size={18}/></button>}
      </div>
      {selected && <div className={s.selection}>
        <button className={s.subtle} onClick={() => setSelected(new Set(all ? [] : data.sets.map(item => item.key)))}>
          {all ? "Clear all" : "Select all"}
        </button>
        <span role="status">{selected.size} selected</span>
        <button className={s.danger} disabled={!selected.size || saving} onClick={() => setConfirm(true)}>
          <Trash2 size={15}/>Delete
        </button>
      </div>}
      {data.sets.map(item => <button className={s.set} key={item.key} aria-pressed={selected ? selected.has(item.key) : item === current}
        disabled={saving} onClick={() => choose(item.key)}>
        <strong>{item.name}</strong>
        <span>{item.size} {item.size === 1 ? "puzzle" : "puzzles"} · {item.solved === item.size * cycles
          ? "Complete" : "Cycle " + (Math.floor(item.solved / item.size) + 1)}</span>
        {selected ? <Circle className={s.radio} size={20}/>
          : item === current ? <Check size={16}/> : <ChevronRight size={16}/>}
      </button>)}
      {confirm && selected && <CardDialog title={selected.size === 1 ? "Delete this set?" : `Delete ${selected.size} sets?`}
        onDismiss={() => setConfirm(false)}>
        <ul className={s.deleting}>
          {data.sets.filter(item => selected.has(item.key)).map(item => <li key={item.key}>{item.name}</li>)}
        </ul>
        <p className={s.note}>This permanently deletes the selected sets and their cycle histories.</p>
        <div className={s.confirm}>
          <button className={s.secondary} onClick={() => setConfirm(false)}>Cancel</button>
          <button className={s.danger} disabled={saving} onClick={() => {
            remove([...selected]);
            setConfirm(false);
            setSelected(null);
          }}>{selected.size === 1 ? "Delete set" : `Delete ${selected.size} sets`}</button>
        </div>
      </CardDialog>}
    </section>
  );
}
