"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { playerStorage } from "@/app/playerStorage";
import { makeSet, scoreAttempt, summary, type Change, type Collection, type Source, type TrainingSet } from "@/lib/woodpecker";
import Dashboard from "./Dashboard";
import Builder from "./Builder";
import Session from "./Session";
import { createOpponentAnalysis } from "./opponentAccuracy";
import page from "../learn.module.css";
import s from "./Woodpecker.module.css";

const endpoint = "/api/learn/woodpecker";
const guestKey = "woodpecker.sets";
type Mode = "dashboard" | "build" | { offset: number };

function guestSets(): TrainingSet[] {
  return JSON.parse(playerStorage.getItem(guestKey) ?? "[]");
}

async function load(guest: boolean, selected = "", signal?: AbortSignal): Promise<Collection> {
  const url = guest ? "/api/public/woodpecker" : endpoint + "?set=" + encodeURIComponent(selected);
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw new Error("Couldn’t load your sets.");
  if (!guest) return response.json();
  const { guestPack, starter, librarySize } = await response.json();
  const sets = guestSets();
  return {
    guestPack, starter, librarySize, sets: sets.map(summary),
    active: sets.find(item => item.key === selected) ?? sets[0],
  };
}

async function change(guest: boolean, data: Collection, command: Change): Promise<Collection> {
  let updated: TrainingSet | undefined;
  if (guest) {
    const saved = guestSets();
    if (command.action === "remove") {
      const removed = new Set(command.keys);
      const sets = saved.filter(set => !removed.has(set.key));
      playerStorage.setItem(guestKey, JSON.stringify(sets));
      const active = sets.find(set => set.key === data.active?.key) ?? sets[0];
      return { ...data, sets: sets.map(summary), active };
    }
    if (command.action === "create") {
      const pool = command.sourceKey ? saved.find(item => item.key === command.sourceKey)?.puzzles : data.guestPack;
      updated = makeSet(command, pool ?? []) ?? undefined;
    } else if (command.action === "solve") {
      const set = data.active;
      const score = set && scoreAttempt(set, command);
      if (set && score) updated = { ...set, results: [...set.results, score] };
    }
    if (!updated) throw new Error("Couldn’t save your changes.");
    const sets = saved.filter(item => item.key !== command.key);
    sets.unshift(updated);
    playerStorage.setItem(guestKey, JSON.stringify(sets));
    return { ...data, sets: sets.map(summary), active: sets[0] };
  } else {
    const response = await fetch(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command), keepalive: true,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message ?? "Couldn’t save your changes.");
    if (command.action === "remove") return load(false, data.active?.key ?? data.unavailable);
    if (command.action === "solve" && data.active) {
      updated = { ...data.active, results: result.results ?? [...data.active.results, result.score] };
    } else updated = result.set;
  }
  if (!updated) throw new Error("Couldn’t save your changes.");
  return {
    ...data, active: updated, unavailable: undefined,
    sets: [summary(updated), ...data.sets.filter(item => item.key !== command.key)],
  };
}

export default function Woodpecker({ guest }: { guest: boolean }) {
  const [data, setData] = useState<Collection>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [selected, select] = useState("");
  const [mode, open] = useState<Mode>("dashboard");
  const [analysis] = useState(createOpponentAnalysis);
  const training = typeof mode === "object";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; command: Change }>();

  useEffect(() => {
    if (training) return () => analysis.close();
  }, [analysis, training]);

  useEffect(() => {
    const controller = new AbortController();
    load(guest, selected, controller.signal).then(
      value => { if (!controller.signal.aborted) setData(value); },
      () => { if (!controller.signal.aborted) setFailed(true); },
    );
    return () => controller.abort();
  }, [guest, attempt, selected]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [mode, selected, data?.active?.key]);

  if (!data) return <div className={page.notice} role="status">
    {failed ? <>Couldn’t load your sets.<button onClick={() => { setFailed(false); retry(n => n + 1); }}>Try again</button></>
      : "Loading Woodpecker…"}
  </div>;

  const set = data.active;
  async function submit(command: Change) {
    if (!data || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      const next = await change(guest, data, command);
      setData(next);
      if (command.action === "create") {
        open({ offset: 0 });
      } else if (command.action === "remove") {
        for (const key of command.keys) {
          try { playerStorage.removeItem("woodpecker.draft." + key); } catch { /* Optional local draft. */ }
        }
      } else if (next.active?.results.length !== command.offset + 1) {
        open("dashboard");
      }
    } catch (cause) {
      setError({ message: cause instanceof Error ? cause.message : "Couldn’t save your changes.", command });
    } finally {
      setSaving(false);
    }
  }

  const create = (name: string, ids: string[], sourceKey?: string, source?: Source) =>
    submit({ action: "create", key: crypto.randomUUID(), name, ids, sourceKey, source });
  const dashboard = () => { setError(undefined); open("dashboard"); };

  return (
    <section className={s.training}>
      {error && <div role="alert" className={page.notice}>
        {error.message}
        <button onClick={() => submit(error.command)}>{error.command.action === "remove" ? "Retry deletion" : "Retry save"}</button>
      </div>}
      {training && set ? (
        <Session key={set.key + "-" + mode.offset} set={set} offset={mode.offset} analysis={analysis}
          saving={saving} failed={!!error} submit={submit} exit={dashboard}
          next={() => open({ offset: set.results.length })}/>
      ) : <>
        {mode === "build"
          ? <button className={page.back} disabled={saving} onClick={dashboard}><ArrowLeft size={16}/>Woodpecker</button>
          : <Link href="/learn" className={page.back}><ArrowLeft size={16}/>Back to Learn</Link>}
        <header className={s.heading}>
          <div>
            <h1>{mode === "build" ? "Create a set" : "Woodpecker"}</h1>
            <p>{mode === "build" ? "Choose your puzzles once. Each cycle keeps them in the same order."
              : "Repeat the same puzzles for seven cycles. Aim to solve them faster without losing accuracy."}</p>
          </div>
          {mode === "dashboard" && <button className={page.primary} disabled={saving}
            onClick={() => { setError(undefined); open("build"); }}><Plus size={17}/>Create set</button>}
        </header>
        {guest && <p className={s.guest}>Guests can try {data.guestPack?.length} puzzles. Sets reset on reload.
          Sign in to save sets and access all {data.librarySize.toLocaleString("en-US")} puzzles.</p>}
        {mode === "build"
          ? <Builder guestPack={data.guestPack} librarySize={data.librarySize}
              create={(name, ids, source) => create(name, ids, undefined, source)} saving={saving}/>
          : <Dashboard key={set?.key ?? data.unavailable} data={data} set={set} saving={saving}
              select={key => {
                if (key === (set?.key ?? data.unavailable)) return;
                setError(undefined);
                setData(undefined);
                select(key);
                retry(n => n + 1);
              }}
              create={create} remove={keys => submit({ action: "remove", keys })}
              start={() => set && open({ offset: set.results.length })}/>}
      </>}
    </section>
  );
}
