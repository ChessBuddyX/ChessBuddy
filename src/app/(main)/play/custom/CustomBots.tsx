"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, LoaderCircle, Plus, Save, Swords, Trash2 } from "lucide-react";
import { apiFetch } from "@/app/clientRequests";
import { useConfirmation } from "@/app/components/ActionDialog";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { useBoardPreferences } from "@/app/components/chess/BoardSettings";
import { playBotStartSound } from "@/app/hooks/chess/useMoveSound";
import type { Format, Side } from "@/lib/bots";
import { botSettings, initialBot, type BotSettings, type CustomBot } from "@/lib/customBots";
import { MatchOptions } from "../computer/Computer";
import Match from "../computer/Match";
import { customOpponent, type MatchSetup } from "../computer/liveGame";
import BotPicker from "./BotPicker";
import BotEditor from "./BotEditor";
import s from "./custom.module.css";

const endpoint = "/api/custom-bots";
const back = <Link href="/play" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-gold"><ArrowLeft size={16}/> Play chess</Link>;

async function send(body: object): Promise<CustomBot> {
  const response = await apiFetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Couldn’t update your bots.");
  return result.bot;
}

export default function CustomBots({ portraits }: { portraits: string[] }) {
  const { guest } = useGuest();
  if (guest) return null;
  return <AccountBots portraits={portraits} />;
}

function AccountBots({ portraits }: { portraits: string[] }) {
  const [library, setLibrary] = useState<CustomBot[] | "error">();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    apiFetch(endpoint, { signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      return (await response.json()).bots as CustomBot[];
    }).then(data => { if (!signal.aborted) setLibrary(data); })
      .catch(() => { if (!signal.aborted) setLibrary("error"); });
    return () => controller.abort();
  }, [retry]);
  if (Array.isArray(library)) return <Studio initial={library} portraits={portraits} />;
  return <div className="mx-auto max-w-xl px-5 py-10">
    {back}
    <div className="neo-form mt-6 grid justify-items-center gap-4 text-center">
      <h1 className="text-2xl font-bold">Custom bots</h1>
      {library === "error" ? <>
        <p role="alert">Couldn’t load your bots.</p>
        <button className={s.button} onClick={() => { setLibrary(undefined); setRetry(n => n + 1); }}>Retry</button>
      </> : <p role="status">Loading your bots…</p>}
    </div>
  </div>;
}

function settingsFor(bot?: CustomBot) {
  if (!bot) return initialBot;
  const { name, rating, voice, avatar, aggression, defense, risk, trades, opening } = bot;
  return { name, rating, voice, avatar, aggression, defense, risk, trades, opening };
}

function Studio({ initial, portraits }: { initial: CustomBot[]; portraits: string[] }) {
  const [library, setLibrary] = useState(initial);
  const [id, setId] = useState<string | undefined>(initial[0]?.id);
  const [draft, edit] = useState<BotSettings>(() => settingsFor(initial[0]));
  const [side, setSide] = useState<Side | "random">("white");
  const [format, setFormat] = useState<Format>("rapid");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"save" | "play" | "delete">();
  const { requestConfirmation, confirmation } = useConfirmation();
  const [match, setMatch] = useState<MatchSetup & { started: number }>();
  const [prefs] = useBoardPreferences(false);
  const selected = library.find(item => item.id === id);
  const original = settingsFor(selected);
  const dirty = (Object.keys(original) as (keyof BotSettings)[]).some(key => original[key] !== draft[key]);
  const leave = useCallback(() => setMatch(current => current === match ? undefined : current), [match]);

  function select(bot?: CustomBot) {
    setId(bot?.id);
    edit(settingsFor(bot));
    setError("");
  }
  function choose(bot?: CustomBot) {
    if (bot?.id === id) return;
    if (!dirty) return select(bot);
    requestConfirmation({
      title: "Discard changes?", danger: true,
      message: bot ? `Switching to ${bot.name} will discard your unsaved changes.`
        : "Creating a new bot will discard your unsaved changes.",
      cancelLabel: "Keep editing", action: "Discard", onConfirm: () => select(bot),
    });
  }
  async function run(action: "save" | "play" | "delete") {
    if (busy) return;
    setBusy(action);
    setError("");
    try {
      if (action === "delete") {
        await send({ action, id });
        const remaining = library.filter(bot => bot.id !== id);
        setLibrary(remaining);
        select(remaining[0]);
        return;
      }
      const parsed = botSettings.safeParse(draft);
      if (!parsed.success) {
        setError(parsed.error.issues[0].message);
        return;
      }
      const saved = !id || dirty
        ? await send({ action: id ? "update" : "create", id, settings: parsed.data })
        : await send({ action: "play", id });
      setLibrary(id ? library.map(bot => bot.id === id ? saved : bot) : [saved, ...library]);
      select(saved);
      if (action === "play") {
        window.scrollTo({ top: 0, behavior: "instant" });
        setMatch({
          id: crypto.randomUUID(), ...customOpponent(saved), format, started: Date.now(),
          side: side === "random" ? Math.random() < .5 ? "white" : "black" : side,
        });
        if (prefs.sound) playBotStartSound();
      }
    } catch (reason) {
      setMatch(undefined);
      setError(reason instanceof Error ? reason.message : "Couldn’t complete the request.");
    } finally {
      setBusy(undefined);
    }
  }

  if (match?.custom) return <Match key={match.id} setup={match} source={portraits[match.custom.avatar]}
    leave={leave} rematch={() => void run("play")}/>;
  return <div className={s.studio}>
    <fieldset disabled={!!busy} aria-busy={!!busy} className="min-w-0">
      <legend className="sr-only">Your custom bots</legend>
      <header className={s.header}>
        <div className={s.title}>
          <Link href="/play" aria-label="Back to Play chess" title="Play chess"><ArrowLeft size={20}/></Link>
          <h1>Custom bots</h1>
        </div>
        {library.length > 0 && <>
          <BotPicker library={library} selected={selected} choose={choose} />
          <button className={s.button} disabled={!id} onClick={() => choose()}><Plus size={17}/> New bot</button>
        </>}
      </header>
      <div className={s.sheet}>
        <BotEditor bot={draft} format={format} change={patch => {
          edit(current => ({ ...current, ...patch }));
          setError("");
        }}/>
        <div className={s.match}>
          <MatchOptions format={format} setFormat={setFormat} side={side} setSide={setSide} />
        </div>
      </div>
      <div className={s.actions}>
        {error && <p role="alert" className="w-full text-sm text-red-400">{error}</p>}
        {selected && <button className={s.remove} aria-label="Delete bot" title="Delete bot" onClick={() => requestConfirmation({
          title: "Delete bot?", subject: selected.name, icon: Trash2, danger: true,
          message: "This can’t be undone. Saved games will stay in My Games.",
          action: "Delete bot", onConfirm: () => void run("delete"),
        })}>
          {busy === "delete" ? <LoaderCircle size={17} className="motion-safe:animate-spin"/> : <Trash2 size={17}/>}
          <span>Delete bot</span>
        </button>}
        <button className={s.button} disabled={!!id && !dirty} onClick={() => void run("save")}>
          {busy === "save" ? <><LoaderCircle size={16} className="motion-safe:animate-spin"/> Saving</>
            : id && !dirty ? <><Check size={16}/> Saved</> : <><Save size={16}/> {id ? "Save changes" : "Save bot"}</>}
        </button>
        <button className={s.primary} onClick={() => void run("play")}>
          {busy === "play" ? <LoaderCircle size={17} className="motion-safe:animate-spin"/> : <Swords size={17}/>}
          {!id || dirty ? "Save & play" : "Play now"}
        </button>
      </div>
    </fieldset>
    {confirmation}
  </div>;
}
