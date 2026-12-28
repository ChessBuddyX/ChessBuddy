"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DEFAULT_POSITION } from "chess.js";
import { ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { bots, minutes, type BotRecord } from "@/lib/bots";
import { LiveGame, type MatchSetup } from "./liveGame";
import LeaveGuard from "./LeaveGuard";
import { opponent } from "./opponent";
import Portrait from "./Portrait";

const control = "flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm hover:bg-purple/10 disabled:opacity-40";
const primary = "rounded-lg bg-gold px-4 py-3 text-center text-sm font-bold text-primary-foreground";

function time(ms: number) {
  const seconds = Math.ceil(Math.max(ms, 0) / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function Clock({ ms, deadline }: { ms: number; deadline?: number }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const left = deadline && now ? Math.min(ms, deadline - now) : ms;
  return <span className={"ml-auto rounded-lg px-2 py-1 font-mono text-base sm:px-3 sm:text-lg font-bold " +
    (deadline ? left < 10000 ? "bg-red-500 text-white" : "bg-gold text-primary-foreground" : "bg-surface text-muted")}>
    {time(left)}
  </span>;
}

function SaveResult({ record, leave, rematch, onSaved }: { record: BotRecord; onSaved: () => void; leave: () => void; rematch: () => void }) {
  const [status, setStatus] = useState<"saving" | "failed" | "saved">("saving");
  useEffect(() => {
    if (status !== "saving") return;
    let active = true;
    fetch("/api/games", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ botGame: record }), keepalive: record.moves.length < 1000 })
      .then(async response => {
        if (!response.ok || !(await response.json()).success) throw new Error();
        if (active) { setStatus("saved"); onSaved(); }
      })
      .catch(() => { if (active) setStatus("failed"); });
    return () => { active = false; };
  }, [record, status, onSaved]);

  if (status === "saving") return <p role="status">Saving game…</p>;
  if (status === "failed") return <div role="alert" className="space-y-2">
    <p>Couldn’t save your game.</p>
    <button className={primary} onClick={() => setStatus("saving")}>Retry save</button>
  </div>;
  return <div className="grid gap-2">
    <Link href="/games" className="mb-2 text-sm text-purple underline">Saved to Games ↗</Link>
    <button onClick={rematch} className={primary}>Rematch</button>
    <button onClick={leave} className={control}>Change opponent</button>
  </div>;
}

export default function Match({ setup, leave, rematch }: {
  setup: MatchSetup & { started: number }; leave: () => void; rematch: () => void;
}) {
  const [game] = useState(() => new LiveGame(setup, setup.started));
  const [view, update] = useState(() => game.snapshot());
  const [cursor, seek] = useState<number | null>(null);
  const destination = useRef<(() => void) | undefined>(undefined);
  const onSaved = useCallback(() => {
    const proceed = destination.current;
    destination.current = undefined;
    if (proceed) {
      // Clear the match before Next restores this page from its navigation cache.
      leave();
      proceed();
    }
  }, [leave]);
  const engine = useRef<ReturnType<typeof opponent> | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const bot = bots[setup.bot];
  const human = setup.side === "white" ? "w" : "b";
  const { moves, turn, result, record, deadline, paused } = view;
  const ply = cursor ?? moves.length;
  const live = ply === moves.length;
  const last = moves[ply - 1];

  const act = useCallback((action: Parameters<LiveGame["act"]>[0]) => {
    if (!game.act(action, Date.now())) return false;
    const next = game.snapshot();
    update(next);
    if (next.result || next.paused) seek(null);
    return true;
  }, [game]);

  useEffect(() => {
    if (result) return;
    engine.current = opponent(setup);
    return () => engine.current?.dispose();
  }, [setup, result]);

  useEffect(() => {
    if (result || paused || turn === human) return;
    return engine.current?.reply(view.fen, moves, lan => act({ lan, human: false }), () => act("engineError"));
  }, [act, human, turn, moves, view.fen, result, paused]);

  useEffect(() => {
    if (result || paused || deadline === null) return;
    const timer = window.setTimeout(() => act("timeout"), Math.max(0, deadline - Date.now()) + 1);
    return () => window.clearTimeout(timer);
  }, [act, deadline, result, paused]);

  useEffect(() => {
    const el = list.current;
    if (el && live) el.scrollTop = el.scrollHeight;
  }, [moves, live]);

  function player(color: "w" | "b") {
    const me = color === human;
    return <div className="flex h-11 items-center gap-1.5 text-sm sm:h-14 sm:gap-2 sm:text-base">
      {me ? <span className="grid size-8 sm:size-10 place-items-center rounded-full bg-purple/15 font-serif text-2xl">{human === "w" ? "♔" : "♚"}</span>
        : <Portrait index={setup.bot} className="size-8 sm:size-10" />}
      <strong>{me ? "You" : bot.name}</strong>
      {!me && <span className="text-sm text-muted">{bot.rating}</span>}
      {deadline === null ? <span className="ml-auto text-xs text-muted">No Timer</span> :
        <Clock ms={view.clocks[color]} deadline={!result && !paused && color === turn ? deadline : undefined} />}
      {me && !result && <LeaveGuard game={game} resign={proceed => {
        if (act("resign")) destination.current = proceed;
      }} />}
    </div>;
  }

  return <div className="mx-auto grid max-w-5xl items-start gap-3 p-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6 lg:py-6">
    <div className="mx-auto w-full max-w-[min(640px,calc(100dvh-175px))] max-sm:max-w-full">
      {player(human === "w" ? "b" : "w")}
      <ChessBoard position={last?.fen ?? DEFAULT_POSITION} boardOrientation={setup.side}
        captureHistory={false} enableToT={false} showAccuracy={false}
        lastMove={last ? { from: last.lan.slice(0,2), to: last.lan.slice(2,4) } : null}
        isDraggable={live && !result && human === turn}
        onPieceDrop={(from, to, promotion) => live && act({ lan: from + to + (promotion ?? ""), human: true })} />
      {player(human)}
    </div>
    <section className="space-y-2 rounded-xl border border-border bg-surface p-3 sm:space-y-3 sm:p-4 lg:mt-14">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-semibold capitalize">{setup.format === "untimed" ? "No Timer" : setup.format + " · " + minutes[setup.format] + " min"}</h1>
        <span role="status" className="text-sm text-gold">{result ? result.result : paused ? "Paused" : !live ? "Replay" :
          (turn === human ? "Your turn" : bot.name + " is thinking…") + (view.check ? " · Check" : "")}</span>
      </div>
      {result && record && <div className="space-y-3 border-t border-border pt-4">
        <h2 className="text-xl font-bold">{result.label} · {result.reason}</h2>
        <SaveResult record={record} onSaved={onSaved} leave={leave} rematch={rematch} />
      </div>}
      {paused && <div className="grid gap-2 text-sm">
        <p role="alert">Stockfish stopped responding.</p>
        <button className={primary} onClick={() => act("retry")}>Retry engine</button>
      </div>}
      <div className="flex items-center justify-between border-t border-border pt-3">
        <h2 className="text-sm text-muted">Move history</h2>
        <div className="flex gap-1">
          <button className={control} aria-label="Previous move" disabled={!ply} onClick={() => seek(ply-1)}><ChevronLeft size={15}/></button>
          <button className={control} aria-label="Next move" disabled={live} onClick={() => seek(ply+1 === moves.length ? null : ply+1)}><ChevronRight size={15}/></button>
          <button className={control} aria-label="Latest position" disabled={live} onClick={() => seek(null)}><ChevronsRight size={15}/></button>
        </div>
      </div>
      {!live && !result && <button className={primary + " w-full"} onClick={() => seek(null)}>Return to live game</button>}
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="grid grid-cols-[2rem_1fr_1fr] bg-background/60 py-2 text-center text-xs font-semibold">
          <span className="text-muted">#</span>
          <span>White · {human === "w" ? "You" : bot.name}</span>
          <span>Black · {human === "b" ? "You" : bot.name}</span>
        </div>
        <div ref={list} className="max-h-36 overflow-y-auto text-sm lg:max-h-[48dvh]">
          {!moves.length && <p className="p-3 text-center text-xs text-muted">White moves first</p>}
          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, row) =>
            <div key={row} className="grid grid-cols-[2rem_1fr_1fr] items-center text-center even:bg-background/30">
              <span className="text-xs text-muted">{row + 1}.</span>
              {moves.slice(row * 2, row * 2 + 2).map((m, col) => {
                const step = row * 2 + col + 1;
                return <button key={step} className="rounded-md px-1 py-2 hover:bg-purple/10 aria-current:bg-purple/20 aria-current:text-purple"
                  aria-current={ply === step} title={deadline === null ? m.san : time(m.ms)}
                  onClick={() => seek(step === moves.length ? null : step)}>{m.san}</button>;
              })}
            </div>)}
        </div>
      </div>
    </section>
  </div>;
}
