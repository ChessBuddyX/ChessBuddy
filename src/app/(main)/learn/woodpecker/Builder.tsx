import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Shuffle } from "lucide-react";
import {
  browse, maxSetSize, pageSize, ratingBands, themeName,
  type Browse, type PuzzlePage, type Source, type TrainingPuzzle,
} from "@/lib/woodpecker";
import { Diagram } from "../TechniqueCatalog";
import page from "../learn.module.css";
import s from "./Woodpecker.module.css";

interface Props {
  guestPack?: TrainingPuzzle[];
  librarySize: number;
  create: (name: string, ids: string[], source: Source) => void;
  saving: boolean;
}

const initial: Browse = { source: "library", theme: "", band: "", page: 0, seed: 0 };

async function search(query: Browse, signal: AbortSignal): Promise<PuzzlePage> {
  const params = new URLSearchParams({
    view: "browse", source: query.source, band: query.band, theme: query.theme,
    page: String(query.page), seed: String(query.seed),
  });
  const response = await fetch("/api/learn/woodpecker?" + params, { cache: "no-store", signal });
  if (!response.ok) throw new Error();
  return response.json();
}

export default function Builder({ guestPack, librarySize, create, saving }: Props) {
  const [name, setName] = useState("");
  const [count, setCount] = useState("8");
  const [manual, setManual] = useState<string[]>();
  const [preview, setPreview] = useState("");
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<{ query: Browse; page?: PuzzlePage }>();
  const [tags, setTags] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const pending = guestPack ? Promise.resolve(browse(guestPack, query, row => row.fen))
      : search(query, controller.signal);
    pending.then(value => {
      if (controller.signal.aborted) return;
      setTags(value.tags);
      setResult({ query, page: value });
    }, () => { if (!controller.signal.aborted) setResult({ query }); });
    return () => controller.abort();
  }, [guestPack, query]);

  const loading = result?.query !== query;
  const data = loading ? undefined : result.page;
  const limit = data?.suggested.length ?? 0;
  const selected = manual ?? data?.suggested.slice(0, Number(count)) ?? [];
  const current = data?.items.find(item => item.id === preview) ?? data?.items[0];
  const pages = Math.ceil((data?.matches ?? 0) / pageSize);

  function filter(change: Partial<Browse>) {
    setQuery({ ...query, page: 0, ...change });
    setManual(undefined);
    setPreview("");
  }
  function turnPage(number: number) {
    setQuery({ ...query, page: number });
    setPreview("");
  }

  return <form className={s.columns} onSubmit={event => {
    event.preventDefault();
    if (name.trim() && data && selected.length && !saving) create(name, selected, query.source);
  }}>
    <fieldset className={s.card + " " + s.form} disabled={saving}>
      <label>Set name
        <input required value={name} maxLength={60} placeholder="e.g. Forks and pins" onChange={e => setName(e.target.value)}/>
      </label>
      {!guestPack && <label>Puzzle source
        <select value={query.source} onChange={e => { setTags([]); filter({ ...initial, source: e.target.value as Source }); }}>
          <option value="library">Woodpecker library ({librarySize.toLocaleString("en-US")})</option>
          <option value="mistake">My game mistakes</option>
          <option value="practice">Missed Practice puzzles</option>
        </select>
      </label>}
      <div className={s.fields}>
        <label>Theme
          <select value={query.theme} onChange={e => filter({ theme: e.target.value })}>
            <option value="">All themes</option>
            {tags.map(tag => <option key={tag} value={tag}>{themeName(tag)}</option>)}
          </select>
        </label>
        {!guestPack && <label>Puzzle rating
          <select value={query.band} onChange={e => filter({ band: e.target.value })}>
            <option value="">Any rating</option>
            {ratingBands.map(band => <option key={band.key} value={band.key}>{band.title}</option>)}
          </select>
        </label>}
      </div>
      <div className={s.fields}>
        <label>Set size
          <input type="number" min={1} max={limit || 1} value={manual ? selected.length : count && Math.min(limit, Number(count))}
            disabled={!limit} onChange={e => { setCount(e.target.value); setManual(undefined); }}/>
        </label>
        <button className={s.secondary} type="button" disabled={limit < 2}
          onClick={() => filter({ seed: Math.floor(Math.random() * 4294967295) + 1 })}>
          <Shuffle size={16}/>Shuffle selection
        </button>
      </div>
      <p className={s.note} role="status">{data
        ? data.matches.toLocaleString("en-US") + " matches · " + selected.length + " selected. " +
          (data.matches > maxSetSize ? "Up to " + maxSetSize + " per set." : "Use the list to handpick positions.")
        : loading ? "Loading puzzles…" : "Couldn’t load puzzles."}</p>
      <button className={page.primary} disabled={!data || !name.trim() || !selected.length}>Create & start <ArrowRight size={16}/></button>
    </fieldset>
    <section className={s.card} aria-busy={loading}>
      {current && data ? <>
        <div className={s.feature}>
          <Diagram fen={current.fen}/>
          <div>
            <span className={page.eyebrow}>Preview</span>
            <h2>{current.fen.includes(" w ") ? "White" : "Black"} to move</h2>
            <p>{current.themes.slice(0, 3).map(themeName).join(" · ")}</p>
          </div>
        </div>
        {pages > 1 && <div className={s.pager}>
          <button type="button" aria-label="Previous page" disabled={saving || !query.page} onClick={() => turnPage(query.page - 1)}>
            <ChevronLeft size={18}/>
          </button>
          <span>Page {query.page + 1} of {pages}</span>
          <button type="button" aria-label="Next page" disabled={saving || query.page + 1 >= pages} onClick={() => turnPage(query.page + 1)}>
            <ChevronRight size={18}/>
          </button>
        </div>}
        <div className={s.list} key={query.page}>
          {data.items.map((item, i) => <div key={item.id}>
            <input type="checkbox" aria-label={"Include puzzle " + (query.page * pageSize + i + 1)}
              checked={selected.includes(item.id)} disabled={saving || (selected.length >= maxSetSize && !selected.includes(item.id))}
              onChange={e => setManual(e.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id))}/>
            <button type="button" aria-pressed={item === current} onClick={() => setPreview(item.id)}>
              <span>{query.page * pageSize + i + 1}. {themeName(query.theme || item.themes[0] || "Tactic")}</span>
              <span>{item.rating ?? (item.fen.includes(" w ") ? "White" : "Black")}</span>
            </button>
          </div>)}
        </div>
      </> : loading ? <p className={s.note}>Loading preview…</p>
        : !data ? <button type="button" className={s.secondary} onClick={() => setQuery({ ...query })}>Retry</button>
          : <p className={s.note}>{query.theme || query.band ? "No matching puzzles. Try another theme or rating."
            : query.source === "practice" ? "No missed Practice puzzles in your review queue."
            : "No verified mistakes yet. Review your games to collect positions here."}</p>}
    </section>
  </form>;
}
